using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using server.Controllers;
using server.Services;
using Xunit;

namespace server.Tests;

public class Phase3AuthorizationTests
{
    [Theory]
    [InlineData(typeof(ContentController))]
    [InlineData(typeof(ContentEventsController))]
    [InlineData(typeof(ContentNewsController))]
    [InlineData(typeof(ContentGalleryController))]
    [InlineData(typeof(ContentStatsController))]
    [InlineData(typeof(ContentContactController))]
    [InlineData(typeof(ContentMediaController))]
    [InlineData(typeof(ReportsController))]
    public void ContentManagementControllers_RequireSuperAdminOrLegacyAdminRole(Type controllerType)
    {
        var authorize = controllerType.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(RoleNames.SuperAdminAuthorize, authorize!.Roles);
    }

    [Theory]
    [InlineData(nameof(EventsController.RegisterForEvent))]
    [InlineData(nameof(EventsController.GetRegistrations))]
    [InlineData(nameof(EventsController.GetEventRegistrations))]
    [InlineData(nameof(EventsController.DeleteRegistration))]
    public void EventRegistrationActions_AllowSuperAdminAndOrganizationAdmin(string actionName)
    {
        var method = typeof(EventsController).GetMethod(actionName);
        Assert.NotNull(method);
        var authorize = method!.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(RoleNames.SuperAdminOrOrgAdminAuthorize, authorize!.Roles);
    }

    [Fact]
    public void EventRegistrationReview_RequiresSuperAdmin()
    {
        var method = typeof(EventsController).GetMethod(nameof(EventsController.UpdateRegistrationStatus));
        Assert.NotNull(method);
        var authorize = method!.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(RoleNames.SuperAdminAuthorize, authorize!.Roles);
    }

    [Theory]
    [InlineData(nameof(PublicController.GetApprovedOrganizations))]
    [InlineData(nameof(PublicController.GetPublicStats))]
    [InlineData(nameof(PublicController.GetPublicContactChannels))]
    [InlineData(nameof(EventsController.GetPublishedEvents))]
    [InlineData(nameof(EventsController.GetPublishedEvent))]
    [InlineData(nameof(NewsController.GetNews))]
    [InlineData(nameof(NewsController.GetNewsById))]
    [InlineData(nameof(GalleryController.GetPublishedImages))]
    [InlineData(nameof(GalleryController.GetGalleryImages))]
    public void PublicContentEndpoints_AreAnonymous(string actionName)
    {
        var controllerType = actionName switch
        {
            nameof(PublicController.GetApprovedOrganizations) or nameof(PublicController.GetPublicStats)
                or nameof(PublicController.GetPublicContactChannels) => typeof(PublicController),
            nameof(EventsController.GetPublishedEvents) or nameof(EventsController.GetPublishedEvent) => typeof(EventsController),
            nameof(NewsController.GetNews) or nameof(NewsController.GetNewsById) => typeof(NewsController),
            _ => typeof(GalleryController)
        };

        var method = controllerType.GetMethod(actionName);
        Assert.NotNull(method);
        Assert.NotNull(method!.GetCustomAttribute<AllowAnonymousAttribute>());
        Assert.Null(method.GetCustomAttribute<AuthorizeAttribute>());
    }

    [Fact]
    public void ContactInquirySubmit_IsAnonymousAndRateLimited()
    {
        var method = typeof(ContactController).GetMethod(nameof(ContactController.SubmitInquiry));
        Assert.NotNull(method);
        Assert.NotNull(method!.GetCustomAttribute<AllowAnonymousAttribute>());
        var rateLimit = method.GetCustomAttribute<EnableRateLimitingAttribute>();
        Assert.NotNull(rateLimit);
        Assert.Equal("PublicWriteLimit", rateLimit!.PolicyName);
    }

    [Fact]
    public void LegacyGalleryWrites_RequireSuperAdmin()
    {
        foreach (var actionName in new[]
                 {
                     nameof(GalleryController.UploadGalleryImage),
                     nameof(GalleryController.DeleteGalleryImages)
                 })
        {
            var method = typeof(GalleryController).GetMethod(actionName);
            Assert.NotNull(method);
            var authorize = method!.GetCustomAttribute<AuthorizeAttribute>();
            Assert.NotNull(authorize);
            Assert.Equal(RoleNames.SuperAdminAuthorize, authorize!.Roles);
        }
    }
}
