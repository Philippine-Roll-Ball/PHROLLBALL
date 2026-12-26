using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using server.Data;
using server.controllers;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class RoleControllerTests
{
    private static RoleController CreateController(AppDbContext context)
    {
        var controller = new RoleController(context, NullLogger<RoleController>.Instance);
        return TestSupport.WithHttpContext(controller);
    }

    [Theory]
    [InlineData("admin", RoleNames.SuperAdmin)]
    [InlineData("SuperAdmin", RoleNames.SuperAdmin)]
    [InlineData("OrganizationAdmin", RoleNames.OrganizationAdmin)]
    [InlineData("Coach", RoleNames.Coach)]
    [InlineData("Player", RoleNames.Player)]
    public async Task AssignRole_AcceptsCanonicalRolesAndLegacyAdminAlias(string requestedRole, string expectedRole)
    {
        await using var context = TestSupport.CreateContext();
        var player = TestSupport.CreatePlayer("player-1", "player@example.com");
        context.Users.Add(player);
        await context.SaveChangesAsync();
        var controller = CreateController(context);

        var result = await controller.AssignRole(new RoleAssignmentRequest
        {
            Uid = player.UserID,
            Role = requestedRole
        });

        Assert.IsType<OkObjectResult>(result);
        var updated = await context.Users.AsNoTracking().SingleAsync(u => u.UserID == player.UserID);
        Assert.Equal(expectedRole, updated.Role);
    }

    [Fact]
    public async Task AssignRole_RejectsMissingInputUnknownRoleAndUnknownUser()
    {
        await using var context = TestSupport.CreateContext();
        var player = TestSupport.CreatePlayer("player-1", "player@example.com");
        context.Users.Add(player);
        await context.SaveChangesAsync();
        var controller = CreateController(context);

        Assert.IsType<BadRequestObjectResult>(await controller.AssignRole(new RoleAssignmentRequest
        {
            Uid = "",
            Role = "Player"
        }));
        Assert.IsType<BadRequestObjectResult>(await controller.AssignRole(new RoleAssignmentRequest
        {
            Uid = player.UserID,
            Role = "UnknownRole"
        }));
        Assert.IsType<NotFoundObjectResult>(await controller.AssignRole(new RoleAssignmentRequest
        {
            Uid = "missing-user",
            Role = "Player"
        }));
    }
}
