using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using server.Controllers;
using server.controllers;
using server.Services;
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
    public void SensitiveActions_RequireSuperAdminOrLegacyAdminRole(Type controllerType, string actionName)
    {
        var action = controllerType.GetMethod(actionName);
        Assert.NotNull(action);

        var authorize = action!.GetCustomAttribute<AuthorizeAttribute>()
            ?? controllerType.GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal("SuperAdmin,Admin", authorize!.Roles);
    }

    [Theory]
    [InlineData(typeof(OrganizationController), nameof(OrganizationController.GetOrganizations))]
    [InlineData(typeof(OrganizationController), nameof(OrganizationController.GetOrganization))]
    [InlineData(typeof(OrganizationController), nameof(OrganizationController.UpdateOrganization))]
    public void OrganizationReadAndUpdate_AllowSuperAdminAndOrganizationAdmin(
        Type controllerType,
        string actionName)
    {
        var action = controllerType.GetMethod(actionName);
        Assert.NotNull(action);

        var authorize = action!.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(RoleNames.SuperAdminOrOrgAdminAuthorize, authorize!.Roles);
    }

    [Theory]
    [InlineData(typeof(OrganizationController), nameof(OrganizationController.CreateOrganization))]
    [InlineData(typeof(OrganizationController), nameof(OrganizationController.UpdateOrganizationStatus))]
    [InlineData(typeof(ApplicationController), nameof(ApplicationController.GetApplicationsForReview))]
    [InlineData(typeof(ApplicationController), nameof(ApplicationController.GetApplicationForReview))]
    [InlineData(typeof(ApplicationController), nameof(ApplicationController.ReviewApplication))]
    public void SuperAdminOnlyActions_RequireSuperAdminOrLegacyAdminRole(
        Type controllerType,
        string actionName)
    {
        var action = controllerType.GetMethod(actionName);
        Assert.NotNull(action);

        var authorize = action!.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(RoleNames.SuperAdminAuthorize, authorize!.Roles);
    }

    [Fact]
    public void ApplicantEndpoints_DoNotRequirePreExistingAccountRole()
    {
        foreach (var methodName in new[]
                 {
                     nameof(ApplicationController.CreateApplication),
                     nameof(ApplicationController.GetOwnApplications),
                     nameof(ApplicationController.GetOwnApplication),
                     nameof(ApplicationController.UpdateApplication),
                     nameof(ApplicationController.SubmitApplication),
                     nameof(ApplicationController.UploadDocument),
                     nameof(ApplicationController.DeleteDocument),
                     nameof(ApplicationController.DownloadDocument)
                 })
        {
            var method = typeof(ApplicationController).GetMethod(methodName);
            Assert.NotNull(method);
            Assert.Null(method!.GetCustomAttribute<AuthorizeAttribute>());
        }
    }

    [Fact]
    public void PublicOrganizationsEndpoint_IsAnonymous()
    {
        var method = typeof(PublicController).GetMethod(nameof(PublicController.GetApprovedOrganizations));
        Assert.NotNull(method);
        Assert.NotNull(method!.GetCustomAttribute<AllowAnonymousAttribute>());
        Assert.Null(method.GetCustomAttribute<AuthorizeAttribute>());
    }

    [Fact]
    public void UserRegistration_IsAvailableWithoutAdminRole()
    {
        var register = typeof(server.UserController).GetMethod(nameof(server.UserController.Register));

        Assert.NotNull(register);
        Assert.Null(register!.GetCustomAttribute<AuthorizeAttribute>());
    }
}
