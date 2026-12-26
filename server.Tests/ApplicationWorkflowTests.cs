using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Controllers;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class ApplicationWorkflowTests
{
    private static readonly ApplicantIdentity Applicant =
        new("firebase-applicant-1", "applicant@example.com", null);

    private static async Task<int> CreateApplicationAsync(
        ApplicationController controller,
        AppDbContext context,
        string type,
        string payloadJson,
        bool submit = false)
    {
        var result = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = type,
            Payload = TestSupport.Json(payloadJson),
            Submit = submit
        });

        var created = Assert.IsType<CreatedAtActionResult>(result);
        var detail = Assert.IsType<ApplicationDetailDto>(created.Value);
        Assert.True(await context.Applications.AnyAsync(a => a.ApplicationID == detail.ApplicationID));
        return detail.ApplicationID;
    }

    [Fact]
    public async Task CreateApplication_RequiresResolvedIdentity()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(context, identity: null);

        var result = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Organization",
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson())
        });

        Assert.IsType<UnauthorizedObjectResult>(result);
        Assert.Empty(context.Applications);
    }

    [Fact]
    public async Task CreateApplication_RejectsInvalidPayloadAndInvalidType()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(context, Applicant);

        var invalidType = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Unknown",
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson())
        });
        Assert.IsType<BadRequestObjectResult>(invalidType);

        var incomplete = TestSupport.Json("""{"organization":{"name":"Only Name"},"representative":{}}""");
        var invalidPayload = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Organization",
            Payload = incomplete
        });
        Assert.IsType<BadRequestObjectResult>(invalidPayload);

        var nonObject = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Organization",
            Payload = TestSupport.Json("[]")
        });
        Assert.IsType<BadRequestObjectResult>(nonObject);
        Assert.Empty(context.Applications);
    }

    [Fact]
    public async Task CreateApplication_RejectsUnapprovedOrganizationForPlayer()
    {
        await using var context = TestSupport.CreateContext();
        var pending = TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending);
        context.Organizations.Add(pending);
        await context.SaveChangesAsync();

        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(context, Applicant);
        var result = await controller.CreateApplication(new CreateApplicationDto
        {
            Type = "Player",
            Payload = TestSupport.Json(TestSupport.PlayerPayloadJson(pending.OrganizationID))
        });

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(context.Applications);
    }

    [Fact]
    public async Task ApplicantDraftFlow_IsOwnedAndEditableOnlyBeforeSubmissionOrRevision()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, resolver, _, _, _) = TestSupport.CreateApplicationController(context, Applicant);

        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Organization",
            TestSupport.OrganizationPayloadJson("Draft Org"));

        var ownList = await controller.GetOwnApplications();
        var ownOk = Assert.IsType<OkObjectResult>(ownList);
        Assert.Single(Assert.IsType<List<ApplicationSummaryDto>>(ownOk.Value));

        var otherResolverTarget = TestSupport.CreateApplicationController(
            context,
            identity: new ApplicantIdentity("other-uid", "other@example.com", null));
        var (otherController, otherResolver, _, _, _) = otherResolverTarget;
        Assert.IsType<NotFoundObjectResult>(await otherController.GetOwnApplication(appId));
        var otherList = await otherController.GetOwnApplications();
        Assert.Empty(Assert.IsType<List<ApplicationSummaryDto>>(
            Assert.IsType<OkObjectResult>(otherList).Value));

        resolver.Identity = Applicant;
        var updated = await controller.UpdateApplication(appId, new UpdateApplicationPayloadDto
        {
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson("Renamed Org"))
        });
        var updateOk = Assert.IsType<OkObjectResult>(updated);
        var updateDetail = Assert.IsType<ApplicationDetailDto>(updateOk.Value);
        Assert.Equal("Renamed Org", updateDetail.Payload.GetProperty("organization").GetProperty("name").GetString());

        var submitted = await controller.SubmitApplication(appId);
        var submittedDetail = Assert.IsType<ApplicationDetailDto>(
            Assert.IsType<OkObjectResult>(submitted).Value);
        Assert.Equal(ApplicationStatuses.Submitted, submittedDetail.Status);
        Assert.NotNull(submittedDetail.SubmittedAt);

        var blockedUpdate = await controller.UpdateApplication(appId, new UpdateApplicationPayloadDto
        {
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson("Blocked Org"))
        });
        Assert.IsType<ConflictObjectResult>(blockedUpdate);

        var adminUser = FakeCurrentUserService.ForRole(
            RoleNames.SuperAdmin,
            "super-1",
            "super@example.com");
        var (adminController, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: Applicant,
            currentUser: adminUser);

        var revision = await adminController.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "NeedsRevision", Remarks = "Please fix logo" });
        var revisionDetail = Assert.IsType<ApplicationDetailDto>(
            Assert.IsType<OkObjectResult>(revision).Value);
        Assert.Equal(ApplicationStatuses.NeedsRevision, revisionDetail.Status);

        var revisedUpdate = await controller.UpdateApplication(appId, new UpdateApplicationPayloadDto
        {
            Payload = TestSupport.Json(TestSupport.OrganizationPayloadJson("Final Org"))
        });
        Assert.IsType<OkObjectResult>(revisedUpdate);

        resolver.Identity = Applicant;
        var resubmitted = await controller.SubmitApplication(appId);
        var resubmittedDetail = Assert.IsType<ApplicationDetailDto>(
            Assert.IsType<OkObjectResult>(resubmitted).Value);
        Assert.Equal(ApplicationStatuses.Submitted, resubmittedDetail.Status);
        Assert.Null(resubmittedDetail.ReviewedBy);
        Assert.Null(resubmittedDetail.ReviewRemarks);
    }

    [Fact]
    public async Task ReviewApplication_RequiresRemarksForFinalDecisions()
    {
        await using var context = TestSupport.CreateContext();
        var adminUser = FakeCurrentUserService.ForRole(
            RoleNames.SuperAdmin,
            "super-1",
            "super@example.com");
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: Applicant,
            currentUser: adminUser);
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Organization",
            TestSupport.OrganizationPayloadJson("Review Org"),
            submit: true);

        var invalidDecision = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Maybe", Remarks = "test" });
        Assert.IsType<BadRequestObjectResult>(invalidDecision);

        var missingRemarks = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved" });
        Assert.IsType<BadRequestObjectResult>(missingRemarks);

        var rejected = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Rejected", Remarks = "Incomplete documents" });
        var rejectedDetail = Assert.IsType<ApplicationDetailDto>(
            Assert.IsType<OkObjectResult>(rejected).Value);
        Assert.Equal(ApplicationStatuses.Rejected, rejectedDetail.Status);
        Assert.Equal("super@example.com", rejectedDetail.ReviewedBy);
        Assert.Equal("Incomplete documents", rejectedDetail.ReviewRemarks);
        Assert.NotNull(rejectedDetail.ReviewedAt);

        var secondReview = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Retry" });
        Assert.IsType<ConflictObjectResult>(secondReview);
        Assert.Empty(context.Organizations);
    }

    [Fact]
    public async Task ReviewApplication_DraftCannotBeReviewed()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: Applicant,
            currentUser: FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Organization",
            TestSupport.OrganizationPayloadJson("Draft Review Org"));

        var result = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "ok" });

        Assert.IsType<ConflictObjectResult>(result);
    }

    [Fact]
    public async Task ApproveOrganizationApplication_CreatesApprovedOrganizationAndOrganizationAdmin()
    {
        await using var context = TestSupport.CreateContext();
        var adminUser = FakeCurrentUserService.ForRole(
            RoleNames.SuperAdmin,
            "super-1",
            "super@example.com");
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: Applicant,
            currentUser: adminUser);
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Organization",
            TestSupport.OrganizationPayloadJson("Approved Rollers"),
            submit: true);

        var result = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Requirements complete" });

        var ok = Assert.IsType<OkObjectResult>(result);
        var detail = Assert.IsType<ApplicationDetailDto>(ok.Value);
        Assert.Equal(ApplicationStatuses.Approved, detail.Status);
        Assert.Equal("super@example.com", detail.ReviewedBy);
        Assert.Equal("Requirements complete", detail.ReviewRemarks);

        var organization = await context.Organizations.SingleAsync();
        Assert.Equal("Approved Rollers", organization.Name);
        Assert.Equal(OrganizationStatuses.Approved, organization.Status);
        Assert.Equal("super@example.com", organization.ApprovedBy);
        Assert.NotNull(organization.ApprovedAt);

        var user = await context.Users.OfType<OrganizationAdmin>().SingleAsync();
        Assert.Equal(Applicant.FirebaseUid, user.UserID);
        Assert.Equal(Applicant.Email, user.Email);
        Assert.Equal(RoleNames.OrganizationAdmin, user.Role);
        Assert.Equal(organization.OrganizationID, user.OrganizationID);
        Assert.Equal("Maria", user.FirstName);
        Assert.Equal("Reyes", user.LastName);
        Assert.Equal("Active", user.MembershipStatus);

        var application = await context.Applications.SingleAsync();
        Assert.Equal(user.UserID, application.ApplicantUserID);
        Assert.Equal(organization.OrganizationID, application.OrganizationID);

        var duplicate = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Again" });
        Assert.IsType<ConflictObjectResult>(duplicate);
    }

    [Fact]
    public async Task ApprovePlayerApplication_CreatesPlayerWithNumberMembershipAndOrganization()
    {
        await using var context = TestSupport.CreateContext();
        var org = TestSupport.CreateOrganization("Player Org", OrganizationStatuses.Approved);
        context.Organizations.Add(org);
        await context.SaveChangesAsync();

        var (controller, _, _, generator, _) = TestSupport.CreateApplicationController(
            context,
            identity: Applicant,
            currentUser: FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Player",
            TestSupport.PlayerPayloadJson(org.OrganizationID),
            submit: true);

        var result = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Verified" });

        Assert.IsType<OkObjectResult>(result);
        var player = await context.Users.OfType<Player>().SingleAsync();
        Assert.Equal(Applicant.FirebaseUid, player.UserID);
        Assert.Equal(Applicant.Email, player.Email);
        Assert.Equal(RoleNames.Player, player.Role);
        Assert.Equal(org.OrganizationID, player.OrganizationID);
        Assert.Equal("Active", player.MembershipStatus);
        Assert.Equal("PRBA-P-2026-000001", player.PlayerNumber);

        var application = await context.Applications.SingleAsync();
        Assert.Equal(ApplicationStatuses.Approved, application.Status);
        Assert.Equal(player.UserID, application.ApplicantUserID);
        Assert.Equal(org.OrganizationID, application.OrganizationID);
        Assert.NotNull(generator);
    }

    [Fact]
    public async Task ApprovePlayerApplication_PlayerCannotSelfRegisterIntoSubmittedApplicationOfAnotherAccount()
    {
        await using var context = TestSupport.CreateContext();
        var existingPlayer = TestSupport.CreatePlayer("existing-uid", "existing@example.com");
        context.Users.Add(existingPlayer);
        await context.SaveChangesAsync();

        var existingIdentity = new ApplicantIdentity("existing-uid", "existing@example.com", "existing-uid");
        var (controller, resolver, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: existingIdentity,
            currentUser: FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Player",
            TestSupport.PlayerPayloadJson(null),
            submit: true);

        resolver.Identity = new ApplicantIdentity("intruder-uid", "intruder@example.com", null);
        var unauthorizedReview = await controller.GetOwnApplication(appId);
        Assert.IsType<NotFoundObjectResult>(unauthorizedReview);

        var result = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Approved" });
        Assert.IsType<OkObjectResult>(result);

        var updated = await context.Users.OfType<Player>().SingleAsync();
        Assert.Equal(existingPlayer.UserID, updated.UserID);
        Assert.Equal("PRBA-P-2026-000001", updated.PlayerNumber);
        Assert.Equal("Active", updated.MembershipStatus);
    }

    [Fact]
    public async Task ApproveOrganizationApplication_PromotesExistingPlayerAccountWithoutLosingAccount()
    {
        await using var context = TestSupport.CreateContext();
        var existing = TestSupport.CreatePlayer(Applicant.FirebaseUid, Applicant.Email);
        context.Users.Add(existing);
        await context.SaveChangesAsync();

        var identity = new ApplicantIdentity(
            Applicant.FirebaseUid,
            Applicant.Email,
            existing.UserID);
        var (controller, _, _, _, _) = TestSupport.CreateApplicationController(
            context,
            identity: identity,
            currentUser: FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));
        var appId = await CreateApplicationAsync(
            controller,
            context,
            "Organization",
            TestSupport.OrganizationPayloadJson("Promotion Org"),
            submit: true);

        var result = await controller.ReviewApplication(
            appId,
            new ReviewApplicationDto { Decision = "Approved", Remarks = "Approved" });

        Assert.IsType<OkObjectResult>(result);
        var organization = await context.Organizations.SingleAsync();
        var user = await context.Users.SingleAsync(u => u.UserID == existing.UserID);
        Assert.Equal(RoleNames.OrganizationAdmin, user.Role);
        Assert.Equal(organization.OrganizationID, user.OrganizationID);
        Assert.Equal("Maria", user.FirstName);
    }
}
