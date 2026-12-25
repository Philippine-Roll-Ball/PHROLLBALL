using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Controllers;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class OrganizationControllerTests
{
    [Fact]
    public async Task GetOrganizations_SuperAdminSeesAllAndCanFilterByStatus()
    {
        await using var context = TestSupport.CreateContext();
        context.Organizations.AddRange(
            TestSupport.CreateOrganization("Approved Org", OrganizationStatuses.Approved),
            TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending),
            TestSupport.CreateOrganization("Rejected Org", OrganizationStatuses.Rejected));
        await context.SaveChangesAsync();

        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var result = await controller.GetOrganizations();
        var ok = Assert.IsType<OkObjectResult>(result);
        var all = Assert.IsType<List<OrganizationResponseDto>>(ok.Value);
        Assert.Equal(3, all.Count);

        var filtered = await controller.GetOrganizations(status: "pending");
        var filteredOk = Assert.IsType<OkObjectResult>(filtered);
        var pending = Assert.IsType<List<OrganizationResponseDto>>(filteredOk.Value);
        var org = Assert.Single(pending);
        Assert.Equal("Pending Org", org.Name);
        Assert.Equal(OrganizationStatuses.Pending, org.Status);
    }

    [Fact]
    public async Task GetOrganizations_OrganizationAdminSeesOnlyOwnOrganization()
    {
        await using var context = TestSupport.CreateContext();
        var own = TestSupport.CreateOrganization("Own Org");
        var other = TestSupport.CreateOrganization("Other Org");
        var admin = TestSupport.CreateOrganizationAdmin("org-admin-1", "admin@own.example");
        context.AddRange(own, other, admin);
        await context.SaveChangesAsync();
        admin.OrganizationID = own.OrganizationID;
        await context.SaveChangesAsync();

        var currentUser = FakeCurrentUserService.ForRole(
            RoleNames.OrganizationAdmin,
            admin.UserID,
            admin.Email);
        var (controller, _) = TestSupport.CreateOrganizationController(context, currentUser);

        var result = await controller.GetOrganizations();
        var ok = Assert.IsType<OkObjectResult>(result);
        var organizations = Assert.IsType<List<OrganizationResponseDto>>(ok.Value);
        var only = Assert.Single(organizations);
        Assert.Equal(own.OrganizationID, only.OrganizationID);
    }

    [Fact]
    public async Task GetOrganizations_RoleOutsideSuperAdminAndOrgAdminIsForbidden()
    {
        await using var context = TestSupport.CreateContext();
        var currentUser = FakeCurrentUserService.ForRole(RoleNames.Player, "player-1", "player@example.com");
        var (controller, _) = TestSupport.CreateOrganizationController(context, currentUser);

        var result = await controller.GetOrganizations();

        Assert.IsType<ForbidResult>(result);
    }

    [Fact]
    public async Task GetOrganizations_InvalidStatusFilterReturnsBadRequest()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var result = await controller.GetOrganizations(status: "unknown");

        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task CreateOrganization_ApprovedStatusRecordsApprovalAuditFields()
    {
        await using var context = TestSupport.CreateContext();
        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var result = await controller.CreateOrganization(new CreateOrganizationDto
        {
            Name = "  Manila Rollers  ",
            Acronym = " MR ",
            Address = " Manila ",
            ContactEmail = "contact@rollers.example",
            ContactPhone = "09123456789",
            Status = "approved"
        });

        var created = Assert.IsType<CreatedAtActionResult>(result);
        var dto = Assert.IsType<OrganizationResponseDto>(created.Value);
        Assert.Equal("Manila Rollers", dto.Name);
        Assert.Equal("MR", dto.Acronym);
        Assert.Equal(OrganizationStatuses.Approved, dto.Status);
        Assert.Equal("super@example.com", dto.ApprovedBy);
        Assert.NotNull(dto.ApprovedAt);

        var org = await context.Organizations.SingleAsync();
        Assert.Equal(dto.OrganizationID, org.OrganizationID);
    }

    [Fact]
    public async Task CreateOrganization_DefaultsToPendingAndRejectsDuplicateNameOrAcronym()
    {
        await using var context = TestSupport.CreateContext();
        context.Organizations.Add(TestSupport.CreateOrganization("Existing Org", acronym: "EO"));
        await context.SaveChangesAsync();
        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var first = await controller.CreateOrganization(new CreateOrganizationDto
        {
            Name = "New Org",
            Acronym = "NO",
            Address = "Manila",
            ContactEmail = "new@example.com",
            ContactPhone = "09123456789"
        });
        var created = Assert.IsType<CreatedAtActionResult>(first);
        Assert.Equal(OrganizationStatuses.Pending, Assert.IsType<OrganizationResponseDto>(created.Value).Status);

        var duplicateName = await controller.CreateOrganization(new CreateOrganizationDto
        {
            Name = "existing org",
            Address = "Manila",
            ContactEmail = "dupe@example.com",
            ContactPhone = "09123456789"
        });
        Assert.IsType<ConflictObjectResult>(duplicateName);

        var duplicateAcronym = await controller.CreateOrganization(new CreateOrganizationDto
        {
            Name = "Another Org",
            Acronym = "eo",
            Address = "Manila",
            ContactEmail = "dupe2@example.com",
            ContactPhone = "09123456789"
        });
        Assert.IsType<ConflictObjectResult>(duplicateAcronym);

        var invalidStatus = await controller.CreateOrganization(new CreateOrganizationDto
        {
            Name = "Status Org",
            Address = "Manila",
            ContactEmail = "status@example.com",
            ContactPhone = "09123456789",
            Status = "Archived"
        });
        Assert.IsType<BadRequestObjectResult>(invalidStatus);
    }

    [Fact]
    public async Task UpdateOrganization_OrganizationAdminCanEditOwnButNotStatus()
    {
        await using var context = TestSupport.CreateContext();
        var own = TestSupport.CreateOrganization("Own Org", OrganizationStatuses.Pending);
        var other = TestSupport.CreateOrganization("Other Org", OrganizationStatuses.Pending);
        var admin = TestSupport.CreateOrganizationAdmin("org-admin-1", "admin@own.example");
        context.AddRange(own, other, admin);
        await context.SaveChangesAsync();
        admin.OrganizationID = own.OrganizationID;
        await context.SaveChangesAsync();

        var currentUser = FakeCurrentUserService.ForRole(
            RoleNames.OrganizationAdmin,
            admin.UserID,
            admin.Email);
        var (controller, _) = TestSupport.CreateOrganizationController(context, currentUser);

        var update = new UpdateOrganizationDto
        {
            Name = "Own Org Updated",
            Acronym = "OOU",
            Address = "Quezon City",
            ContactEmail = "updated@own.example",
            ContactPhone = "09990001111",
            Description = "Updated"
        };

        var statusChange = await controller.UpdateOrganization(
            own.OrganizationID,
            new UpdateOrganizationDto
            {
                Name = update.Name,
                Acronym = update.Acronym,
                Address = update.Address,
                ContactEmail = update.ContactEmail,
                ContactPhone = update.ContactPhone,
                Status = OrganizationStatuses.Approved
            });
        Assert.IsType<ForbidResult>(statusChange);

        var ownUpdate = await controller.UpdateOrganization(own.OrganizationID, update);
        var ok = Assert.IsType<OkObjectResult>(ownUpdate);
        var dto = Assert.IsType<OrganizationResponseDto>(ok.Value);
        Assert.Equal("Own Org Updated", dto.Name);
        Assert.Equal(OrganizationStatuses.Pending, dto.Status);

        var otherUpdate = await controller.UpdateOrganization(other.OrganizationID, update);
        Assert.IsType<ForbidResult>(otherUpdate);
    }

    [Fact]
    public async Task UpdateOrganization_SuperAdminCanChangeStatusAndApprovalIsAudited()
    {
        await using var context = TestSupport.CreateContext();
        var org = TestSupport.CreateOrganization("Target Org", OrganizationStatuses.Pending);
        context.Organizations.Add(org);
        await context.SaveChangesAsync();
        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var result = await controller.UpdateOrganization(org.OrganizationID, new UpdateOrganizationDto
        {
            Name = "Target Org",
            Address = "Manila",
            ContactEmail = "target@example.com",
            ContactPhone = "09123456789",
            Status = "Approved"
        });

        var ok = Assert.IsType<OkObjectResult>(result);
        var dto = Assert.IsType<OrganizationResponseDto>(ok.Value);
        Assert.Equal(OrganizationStatuses.Approved, dto.Status);
        Assert.Equal("super@example.com", dto.ApprovedBy);
        Assert.NotNull(dto.ApprovedAt);
    }

    [Fact]
    public async Task UpdateOrganizationStatus_ValidatesInputAndPersistsStatus()
    {
        await using var context = TestSupport.CreateContext();
        var org = TestSupport.CreateOrganization("Status Org", OrganizationStatuses.Pending);
        context.Organizations.Add(org);
        await context.SaveChangesAsync();
        var (controller, _) = TestSupport.CreateOrganizationController(context);

        var invalid = await controller.UpdateOrganizationStatus(
            org.OrganizationID,
            new UpdateOrganizationStatusDto { Status = "Bogus" });
        Assert.IsType<BadRequestObjectResult>(invalid);

        var missing = await controller.UpdateOrganizationStatus(
            999,
            new UpdateOrganizationStatusDto { Status = "Inactive" });
        Assert.IsType<NotFoundObjectResult>(missing);

        var updated = await controller.UpdateOrganizationStatus(
            org.OrganizationID,
            new UpdateOrganizationStatusDto { Status = "Inactive" });
        var ok = Assert.IsType<OkObjectResult>(updated);
        Assert.Equal(OrganizationStatuses.Inactive, Assert.IsType<OrganizationResponseDto>(ok.Value).Status);
    }

    [Fact]
    public async Task PublicOrganizations_ReturnsOnlyApprovedSafeFields()
    {
        await using var context = TestSupport.CreateContext();
        context.Organizations.AddRange(
            TestSupport.CreateOrganization("Approved Org", OrganizationStatuses.Approved),
            TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending),
            TestSupport.CreateOrganization("Rejected Org", OrganizationStatuses.Rejected),
            TestSupport.CreateOrganization("Inactive Org", OrganizationStatuses.Inactive));
        await context.SaveChangesAsync();
        var controller = TestSupport.CreatePublicController(context);

        var result = await controller.GetApprovedOrganizations();

        var ok = Assert.IsType<OkObjectResult>(result);
        var organizations = Assert.IsType<List<PublicOrganizationDto>>(ok.Value);
        var only = Assert.Single(organizations);
        Assert.Equal("Approved Org", only.Name);

        var json = JsonSerializer.Serialize(organizations);
        Assert.DoesNotContain("status", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("approvedBy", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("approvedAt", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("createdAt", json, StringComparison.OrdinalIgnoreCase);
    }
}
