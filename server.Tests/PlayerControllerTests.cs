using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Controllers;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class PlayerControllerTests
{
    private sealed class SeedData : IAsyncDisposable
    {
        public required AppDbContext Context { get; init; }
        public required Organization Org1 { get; init; }
        public required Organization Org2 { get; init; }
        public required Organization PendingOrg { get; init; }
        public required Team Team1 { get; init; }
        public required Team Team2 { get; init; }
        public required Player Player1 { get; init; }
        public required Player Player2 { get; init; }
        public required Player Player3 { get; init; }
        public required Coach CoachTeam1 { get; init; }
        public required Coach CoachNoTeam { get; init; }
        public required OrganizationAdmin OrgAdmin1 { get; init; }
        public required OrganizationAdmin OrgAdminNoOrg { get; init; }

        public ValueTask DisposeAsync() => Context.DisposeAsync();
    }

    private static async Task<SeedData> SeedAsync()
    {
        var context = TestSupport.CreateContext();
        var org1 = TestSupport.CreateOrganization("Org One");
        var org2 = TestSupport.CreateOrganization("Org Two");
        var pendingOrg = TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending);
        context.Organizations.AddRange(org1, org2, pendingOrg);
        await context.SaveChangesAsync();

        var team1 = TestSupport.CreateTeam("Team One", org1.OrganizationID);
        var team2 = TestSupport.CreateTeam("Team Two", org1.OrganizationID);
        context.Teams.AddRange(team1, team2);
        await context.SaveChangesAsync();

        var player1 = TestSupport.CreatePlayer(
            "player-1",
            "player1@example.com",
            org1.OrganizationID,
            team1.TeamID,
            "PRBA-P-2026-000001",
            "Juan",
            "Cruz");
        var player2 = TestSupport.CreatePlayer(
            "player-2",
            "player2@example.com",
            org1.OrganizationID,
            team2.TeamID,
            "PRBA-P-2026-000002",
            "Jose",
            "Rizal");
        var player3 = TestSupport.CreatePlayer(
            "player-3",
            "player3@example.com",
            org2.OrganizationID,
            team1.TeamID,
            "PRBA-P-2026-000003",
            "Andres",
            "Bonifacio");
        var coachTeam1 = TestSupport.CreateCoach("coach-1", "coach1@example.com", team1.TeamID, org1.OrganizationID);
        var coachNoTeam = TestSupport.CreateCoach("coach-2", "coach2@example.com", null, org1.OrganizationID);
        var orgAdmin1 = TestSupport.CreateOrganizationAdmin(
            "org-admin-1",
            "orgadmin1@example.com",
            org1.OrganizationID);
        var orgAdminNoOrg = TestSupport.CreateOrganizationAdmin(
            "org-admin-2",
            "orgadmin2@example.com",
            null);

        context.Users.AddRange(
            player1,
            player2,
            player3,
            coachTeam1,
            coachNoTeam,
            orgAdmin1,
            orgAdminNoOrg);
        await context.SaveChangesAsync();

        return new SeedData
        {
            Context = context,
            Org1 = org1,
            Org2 = org2,
            PendingOrg = pendingOrg,
            Team1 = team1,
            Team2 = team2,
            Player1 = player1,
            Player2 = player2,
            Player3 = player3,
            CoachTeam1 = coachTeam1,
            CoachNoTeam = coachNoTeam,
            OrgAdmin1 = orgAdmin1,
            OrgAdminNoOrg = orgAdminNoOrg
        };
    }

    private static PagedResultDto<PlayerRecordDto> AssertPage(IActionResult result)
    {
        var ok = Assert.IsType<OkObjectResult>(result);
        return Assert.IsType<PagedResultDto<PlayerRecordDto>>(ok.Value);
    }

    [Fact]
    public async Task SuperAdmin_SeesAllPlayersAndCanSearchFilterAndPaginate()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));

        var all = AssertPage(await controller.GetPlayers());
        Assert.Equal(3, all.Total);
        Assert.Equal(3, all.Items.Count);

        var search = AssertPage(await controller.GetPlayers(search: "rizal"));
        Assert.Single(search.Items);
        Assert.Equal("player-2", search.Items[0].UserID);

        var byOrg = AssertPage(await controller.GetPlayers(organizationId: seed.Org2.OrganizationID));
        Assert.Single(byOrg.Items);
        Assert.Equal("player-3", byOrg.Items[0].UserID);

        var byTeam = AssertPage(await controller.GetPlayers(teamId: seed.Team1.TeamID));
        Assert.Equal(2, byTeam.Total);

        var byNumber = AssertPage(await controller.GetPlayers(search: "000003"));
        Assert.Single(byNumber.Items);
        Assert.Equal("player-3", byNumber.Items[0].UserID);

        var page1 = AssertPage(await controller.GetPlayers(page: 1, pageSize: 2));
        Assert.Equal(3, page1.Total);
        Assert.Equal(2, page1.Items.Count);
        var page2 = AssertPage(await controller.GetPlayers(page: 2, pageSize: 2));
        Assert.Single(page2.Items);
        Assert.Equal(2, page2.Page);
    }

    [Fact]
    public async Task OrganizationAdmin_SeesAndEditsOnlyOwnOrganizationPlayers()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(
                RoleNames.OrganizationAdmin,
                seed.OrgAdmin1.UserID,
                seed.OrgAdmin1.Email));

        var page = AssertPage(await controller.GetPlayers());
        Assert.Equal(2, page.Total);
        Assert.All(page.Items, item => Assert.Equal(seed.Org1.OrganizationID, item.OrganizationID));
        Assert.DoesNotContain(page.Items, item => item.UserID == "player-3");

        var own = await controller.GetPlayer("player-1");
        Assert.IsType<OkObjectResult>(own);

        var otherOrg = await controller.GetPlayer("player-3");
        Assert.IsType<ForbidResult>(otherOrg);

        var updateOwn = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto
            {
                FirstName = "Juanito",
                OrganizationID = seed.Org2.OrganizationID
            });
        var updated = Assert.IsType<PlayerRecordDto>(
            Assert.IsType<OkObjectResult>(updateOwn).Value);
        Assert.Equal("Juanito", updated.FirstName);
        Assert.Equal(seed.Org1.OrganizationID, updated.OrganizationID);

        var updateOther = await controller.UpdatePlayer(
            "player-3",
            new UpdatePlayerDto { FirstName = "Blocked" });
        Assert.IsType<ForbidResult>(updateOther);

        var noOrgController = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(
                RoleNames.OrganizationAdmin,
                seed.OrgAdminNoOrg.UserID,
                seed.OrgAdminNoOrg.Email));
        Assert.Empty(AssertPage(await noOrgController.GetPlayers()).Items);
    }

    [Fact]
    public async Task Coach_ViewsOnlyAssignedTeamPlayersAndCannotEdit()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.Coach, seed.CoachTeam1.UserID, seed.CoachTeam1.Email));

        var page = AssertPage(await controller.GetPlayers());
        Assert.Equal(2, page.Total);
        Assert.Contains(page.Items, item => item.UserID == "player-1");
        Assert.Contains(page.Items, item => item.UserID == "player-3");
        Assert.DoesNotContain(page.Items, item => item.UserID == "player-2");

        Assert.IsType<OkObjectResult>(await controller.GetPlayer("player-1"));
        Assert.IsType<ForbidResult>(await controller.GetPlayer("player-2"));
        Assert.IsType<ForbidResult>(
            await controller.UpdatePlayer("player-1", new UpdatePlayerDto { FirstName = "No" }));

        var noTeamController = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.Coach, seed.CoachNoTeam.UserID, seed.CoachNoTeam.Email));
        Assert.Empty(AssertPage(await noTeamController.GetPlayers()).Items);
    }

    [Fact]
    public async Task Player_SeesOnlySelfAndUpdatesOnlyOwnAllowedFields()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.Player, "player-1", "player1@example.com"));

        var page = AssertPage(await controller.GetPlayers());
        var own = Assert.Single(page.Items);
        Assert.Equal("player-1", own.UserID);

        Assert.IsType<OkObjectResult>(await controller.GetPlayer("player-1"));
        Assert.IsType<ForbidResult>(await controller.GetPlayer("player-2"));

        var update = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto
            {
                ContactNumber = "09998887777",
                Address = "Quezon City",
                OtherSports = new List<string?> { "Roll Ball", "   ", "Basketball" },
                OrganizationID = seed.Org2.OrganizationID
            });
        var updated = Assert.IsType<PlayerRecordDto>(
            Assert.IsType<OkObjectResult>(update).Value);
        Assert.Equal("09998887777", updated.ContactNumber);
        Assert.Equal("Quezon City", updated.Address);
        Assert.Equal(new[] { "Roll Ball", "Basketball" }, updated.OtherSports);
        Assert.Equal(seed.Org1.OrganizationID, updated.OrganizationID);

        var updateOther = await controller.UpdatePlayer(
            "player-2",
            new UpdatePlayerDto { FirstName = "Blocked" });
        Assert.IsType<ForbidResult>(updateOther);
    }

    [Fact]
    public async Task SuperAdmin_CanUpdateAnyPlayerAndAssignOnlyApprovedOrganization()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));

        var pendingAssignment = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { OrganizationID = seed.PendingOrg.OrganizationID });
        Assert.IsType<BadRequestObjectResult>(pendingAssignment);

        var missingAssignment = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { OrganizationID = 9999 });
        Assert.IsType<BadRequestObjectResult>(missingAssignment);

        var approvedAssignment = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto
            {
                OrganizationID = seed.Org2.OrganizationID,
                FirstName = "Updated",
                Suffix = "Jr."
            });
        var updated = Assert.IsType<PlayerRecordDto>(
            Assert.IsType<OkObjectResult>(approvedAssignment).Value);
        Assert.Equal(seed.Org2.OrganizationID, updated.OrganizationID);
        Assert.Equal("Org Two", updated.OrganizationName);
        Assert.Equal("Updated", updated.FirstName);
        Assert.Equal("Jr.", updated.Suffix);

        var missingPlayer = await controller.GetPlayer("does-not-exist");
        Assert.IsType<NotFoundObjectResult>(missingPlayer);
    }

    [Fact]
    public async Task UpdatePlayer_RejectsInvalidFieldValues()
    {
        await using var seed = await SeedAsync();
        var controller = TestSupport.CreatePlayerController(
            seed.Context,
            FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com"));

        var emptyRequired = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { FirstName = "   " });
        Assert.IsType<BadRequestObjectResult>(emptyRequired);

        var futureBirthDate = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { BirthDate = DateTime.UtcNow.Date.AddDays(1) });
        Assert.IsType<BadRequestObjectResult>(futureBirthDate);

        var tooLong = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { Nationality = new string('a', 16) });
        Assert.IsType<BadRequestObjectResult>(tooLong);

        var tooManySports = await controller.UpdatePlayer(
            "player-1",
            new UpdatePlayerDto { OtherSports = Enumerable.Repeat("Sport", 51).ToList() });
        Assert.IsType<BadRequestObjectResult>(tooManySports);

        var persisted = await seed.Context.Users.OfType<Player>().SingleAsync(p => p.UserID == "player-1");
        Assert.Equal("Juan", persisted.FirstName);
        Assert.Equal(seed.Org1.OrganizationID, persisted.OrganizationID);
    }
}
