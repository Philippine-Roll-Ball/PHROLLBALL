using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using server.Controllers;
using server.controllers;
using Xunit;

namespace server.Tests;

public class AuthorizationTests
{
    [Theory]
    [InlineData(typeof(RoleController), nameof(RoleController.AssignRole))]
    [InlineData(typeof(NewsController), nameof(NewsController.CreateNews))]
    [InlineData(typeof(NewsController), nameof(NewsController.UpdateNews))]
    [InlineData(typeof(NewsController), nameof(NewsController.DeleteNews))]
    [InlineData(typeof(TournamentController), nameof(TournamentController.CreateTournament))]
    [InlineData(typeof(TournamentController), nameof(TournamentController.UpdateTournament))]
    [InlineData(typeof(TournamentController), nameof(TournamentController.DeleteTournament))]
    [InlineData(typeof(TestController), nameof(TestController.GetTestJson))]
    public void SensitiveActions_RequireAdminRole(Type controllerType, string actionName)
    {
        var action = controllerType.GetMethod(actionName);
        Assert.NotNull(action);

        var authorize = action!.GetCustomAttribute<AuthorizeAttribute>()
            ?? controllerType.GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal("Admin", authorize!.Roles);
    }

    [Fact]
    public void UserRegistration_IsAvailableWithoutAdminRole()
    {
        var register = typeof(server.UserController).GetMethod(nameof(server.UserController.Register));

        Assert.NotNull(register);
        Assert.Null(register!.GetCustomAttribute<AuthorizeAttribute>());
    }
}
