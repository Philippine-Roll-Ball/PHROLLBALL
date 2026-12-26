using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Controllers;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class Phase3ContentManagementTests
{
    [Fact]
    public async Task PublicEvents_ReturnsOnlyPublishedAndOrdersUpcomingFirst()
    {
        await using var context = TestSupport.CreateContext();
        context.Tournaments.AddRange(
            TestSupport.CreateEvent("Upcoming Published", startDate: new DateTime(2027, 1, 10), endDate: new DateTime(2027, 1, 11)),
            TestSupport.CreateEvent("Past Published", startDate: new DateTime(2025, 1, 10), endDate: new DateTime(2025, 1, 11)),
            TestSupport.CreateEvent("Draft Event", status: ContentStatuses.Draft, startDate: new DateTime(2027, 2, 1)));
        await context.SaveChangesAsync();

        var controller = TestSupport.CreateEventsController(context);
        var result = await controller.GetPublishedEvents();

        var ok = Assert.IsType<OkObjectResult>(result);
        var events = Assert.IsType<List<PublicEventDto>>(ok.Value);
        Assert.Equal(2, events.Count);
        Assert.Equal("Upcoming Published", events[0].Title);
        Assert.True(events[0].IsUpcoming);
        Assert.Equal("Past Published", events[1].Title);
        Assert.False(events[1].IsUpcoming);
    }

    [Fact]
    public async Task ContentEvents_CreateUpdatePublishValidateAndDelete()
    {
        await using var context = TestSupport.CreateContext();
        var category = TestSupport.CreateContentOption(ContentOptionScopes.EventCategory, "Tournament", "tournament");
        context.ContentOptions.Add(category);
        await context.SaveChangesAsync();

        var controller = TestSupport.CreateContentEventsController(context);
        var created = await controller.CreateEvent(new EventRequestDto
        {
            Title = "  PRBA Cup 2027  ",
            Description = "A national event",
            CategoryID = category.OptionID,
            Location = "Manila",
            StartDate = new DateTime(2027, 3, 1),
            EndDate = new DateTime(2027, 3, 2),
            Status = "draft"
        });

        var createdAt = Assert.IsType<CreatedAtActionResult>(created);
        var createdDto = Assert.IsType<EventAdminResponseDto>(createdAt.Value);
        Assert.Equal("PRBA Cup 2027", createdDto.Title);
        Assert.Equal(ContentStatuses.Draft, createdDto.Status);
        Assert.Equal("Tournament", createdDto.CategoryName);

        var publish = await controller.UpdateEventStatus(
            createdDto.EventID,
            new EventStatusUpdateDto { Status = "published" });
        var publishedDto = Assert.IsType<EventAdminResponseDto>(Assert.IsType<OkObjectResult>(publish).Value);
        Assert.Equal(ContentStatuses.Published, publishedDto.Status);
        Assert.NotNull(publishedDto.PublishedAt);

        var invalidDates = await controller.UpdateEvent(createdDto.EventID, new EventRequestDto
        {
            Title = "Invalid dates",
            StartDate = new DateTime(2027, 3, 5),
            EndDate = new DateTime(2027, 3, 1)
        });
        Assert.IsType<BadRequestObjectResult>(invalidDates);

        var update = await controller.UpdateEvent(createdDto.EventID, new EventRequestDto
        {
            Title = "PRBA Cup 2027 Updated",
            CategoryID = category.OptionID,
            StartDate = new DateTime(2027, 3, 1),
            EndDate = new DateTime(2027, 3, 3),
            Status = "published"
        });
        var updatedDto = Assert.IsType<EventAdminResponseDto>(Assert.IsType<OkObjectResult>(update).Value);
        Assert.Equal("PRBA Cup 2027 Updated", updatedDto.Title);
        Assert.Equal("Tournament", updatedDto.CategoryName);

        var delete = await controller.DeleteEvent(createdDto.EventID);
        Assert.IsType<OkObjectResult>(delete);
        Assert.Empty(await context.Tournaments.ToListAsync());
    }

    [Fact]
    public async Task OrganizationAdmin_RegistersOwnOrganizationAndPlayers_WithScopingAndDuplicatePrevention()
    {
        await using var context = TestSupport.CreateContext();
        var ownOrg = TestSupport.CreateOrganization("Own Org");
        var otherOrg = TestSupport.CreateOrganization("Other Org");
        var admin = TestSupport.CreateOrganizationAdmin("org-admin-1", "admin@own.example");
        var ownPlayer = TestSupport.CreatePlayer("player-1", "player1@own.example", firstName: "Juan");
        var otherPlayer = TestSupport.CreatePlayer("player-2", "player2@other.example", firstName: "Pedro");
        var statusOption = TestSupport.CreateContentOption(ContentOptionScopes.EventRegistrationStatus, "Pending", "pending");
        context.AddRange(ownOrg, otherOrg, admin, ownPlayer, otherPlayer, statusOption);
        await context.SaveChangesAsync();
        admin.OrganizationID = ownOrg.OrganizationID;
        ownPlayer.OrganizationID = ownOrg.OrganizationID;
        otherPlayer.OrganizationID = otherOrg.OrganizationID;
        var tournament = TestSupport.CreateEvent("National Games", startDate: new DateTime(2027, 1, 1));
        context.Tournaments.Add(tournament);
        await context.SaveChangesAsync();

        var currentUser = FakeCurrentUserService.ForRole(RoleNames.OrganizationAdmin, admin.UserID, admin.Email);
        var controller = TestSupport.CreateEventsController(context, currentUser);

        var foreignOrgAttempt = await controller.RegisterForEvent(
            tournament.TournamentID!.Value,
            new EventRegistrationRequestDto { OrganizationID = otherOrg.OrganizationID });
        Assert.IsType<ForbidResult>(foreignOrgAttempt);

        var invalidPlayer = await controller.RegisterForEvent(
            tournament.TournamentID.Value,
            new EventRegistrationRequestDto { PlayerUserIDs = new List<string> { otherPlayer.UserID! } });
        Assert.IsType<BadRequestObjectResult>(invalidPlayer);

        var created = await controller.RegisterForEvent(
            tournament.TournamentID.Value,
            new EventRegistrationRequestDto
            {
                PlayerUserIDs = new List<string> { ownPlayer.UserID! },
                Notes = "Ready to compete"
            });

        var createdResult = Assert.IsType<CreatedAtActionResult>(created);
        var registration = Assert.IsType<EventRegistrationResponseDto>(createdResult.Value);
        Assert.Equal(ownOrg.OrganizationID, registration.OrganizationID);
        Assert.Equal("Pending", registration.StatusName);
        var player = Assert.Single(registration.Players);
        Assert.Equal(ownPlayer.UserID, player.UserID);

        var duplicate = await controller.RegisterForEvent(
            tournament.TournamentID.Value,
            new EventRegistrationRequestDto());
        Assert.IsType<ConflictObjectResult>(duplicate);

        var list = await controller.GetRegistrations();
        var registrations = Assert.IsType<List<EventRegistrationResponseDto>>(
            Assert.IsType<OkObjectResult>(list).Value);
        Assert.Single(registrations);

        var superController = TestSupport.CreateEventsController(context);
        var updated = await superController.UpdateRegistrationStatus(
            registration.RegistrationID,
            new EventRegistrationStatusUpdateDto { StatusOptionID = statusOption.OptionID, ReviewRemarks = "Confirmed" });
        var updatedDto = Assert.IsType<EventRegistrationResponseDto>(
            Assert.IsType<OkObjectResult>(updated).Value);
        Assert.Equal("Pending", updatedDto.StatusName);
        Assert.Equal("Confirmed", updatedDto.ReviewRemarks);
    }

    [Fact]
    public async Task PublicNews_HidesDraftsAndAdminPublishingControlsVisibility()
    {
        await using var context = TestSupport.CreateContext();
        var category = TestSupport.CreateContentOption(ContentOptionScopes.NewsCategory, "Announcement", "announcement");
        context.ContentOptions.Add(category);
        context.News.AddRange(
            TestSupport.CreateNewsItem("Published story", ContentStatuses.Published, category.OptionID),
            TestSupport.CreateNewsItem("Draft story", ContentStatuses.Draft));
        await context.SaveChangesAsync();

        var publicController = TestSupport.CreateNewsController(context);
        var publicList = await publicController.GetNews();
        var publicJson = TestSupport.Json(JsonSerializer.Serialize(
            Assert.IsType<OkObjectResult>(publicList).Value,
            new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        Assert.Equal(1, publicJson.GetProperty("result").GetArrayLength());
        Assert.Equal("Published story", publicJson.GetProperty("result")[0].GetProperty("headline").GetString());

        var adminController = TestSupport.CreateContentNewsController(context);
        var created = await adminController.CreateNews(new NewsRequestDto
        {
            Headline = "Fresh announcement",
            Body = "Body copy",
            CategoryID = category.OptionID,
            Status = "Draft"
        });
        var createdDto = Assert.IsType<NewsAdminResponseDto>(
            Assert.IsType<CreatedAtActionResult>(created).Value);
        Assert.Equal(ContentStatuses.Draft, createdDto.Status);

        var publish = await adminController.UpdateNewsStatus(
            createdDto.Id,
            new NewsStatusUpdateDto { Status = "Published" });
        var publishedDto = Assert.IsType<NewsAdminResponseDto>(Assert.IsType<OkObjectResult>(publish).Value);
        Assert.NotNull(publishedDto.PublishedAt);

        var updated = await adminController.UpdateNews(createdDto.Id, new NewsRequestDto
        {
            Headline = "Fresh announcement updated",
            Body = "Updated body copy",
            CategoryID = category.OptionID,
            Status = "Published"
        });
        var updatedDto = Assert.IsType<NewsAdminResponseDto>(Assert.IsType<OkObjectResult>(updated).Value);
        Assert.Equal("Announcement", updatedDto.CategoryName);

        var refreshedPublic = await publicController.GetNews();
        var refreshedJson = TestSupport.Json(JsonSerializer.Serialize(
            Assert.IsType<OkObjectResult>(refreshedPublic).Value,
            new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        Assert.Equal(2, refreshedJson.GetProperty("result").GetArrayLength());

        var adminList = await adminController.GetNews();
        var paged = Assert.IsType<PagedResultDto<NewsAdminResponseDto>>(Assert.IsType<OkObjectResult>(adminList).Value);
        Assert.Equal(3, paged.Total);
    }

    [Fact]
    public async Task Gallery_UploadsToStorage_PublishesAndDeletesBlob()
    {
        await using var context = TestSupport.CreateContext();
        var category = TestSupport.CreateContentOption(ContentOptionScopes.GalleryCategory, "Events", "events");
        context.ContentOptions.Add(category);
        await context.SaveChangesAsync();
        var storage = new FakeGalleryImageStorage();
        var adminController = TestSupport.CreateContentGalleryController(context, storage);

        var created = await adminController.CreateImage(new GalleryUploadRequestDto
        {
            File = TestSupport.File("action.png", "image/png", TestSupport.PngBytes()),
            Title = "Action shot",
            AltText = "Athlete scoring a goal",
            Caption = "National Games",
            CategoryID = category.OptionID,
            Status = "Published"
        });

        var createdDto = Assert.IsType<GalleryItemResponseDto>(
            Assert.IsType<CreatedAtActionResult>(created).Value);
        Assert.Equal("Action shot", createdDto.Title);
        Assert.Equal(ContentStatuses.Published, createdDto.Status);
        Assert.Contains("blob.example.test", createdDto.ImageUrl);
        var stored = Assert.Single(storage.Objects);
        Assert.Equal("image/png", stored.Value.ContentType);

        var row = await context.GalleryImages.SingleAsync();
        Assert.NotNull(row.StoragePath);

        var publicController = TestSupport.CreateGalleryController(context, storage);
        var publicList = await publicController.GetPublishedImages();
        var publicImages = Assert.IsType<List<PublicGalleryImageDto>>(
            Assert.IsType<OkObjectResult>(publicList).Value);
        Assert.Single(publicImages);
        Assert.Equal("Athlete scoring a goal", publicImages[0].AltText);

        var invalidUpload = await adminController.CreateImage(new GalleryUploadRequestDto
        {
            File = TestSupport.File("not-image.png", "image/png", System.Text.Encoding.ASCII.GetBytes("not an image")),
            Title = "Bad",
            AltText = "Bad"
        });
        Assert.IsType<BadRequestObjectResult>(invalidUpload);

        var update = await adminController.UpdateImage(row.ImageID, new GalleryUpdateRequestDto
        {
            Title = "Action shot updated",
            AltText = "Updated alt text",
            Caption = "Updated caption",
            CategoryID = category.OptionID,
            Status = "Draft",
            SortOrder = 5
        });
        var updatedDto = Assert.IsType<GalleryItemResponseDto>(Assert.IsType<OkObjectResult>(update).Value);
        Assert.Equal(ContentStatuses.Draft, updatedDto.Status);
        Assert.Equal("Events", updatedDto.CategoryName);

        var publicAfterUnpublish = await publicController.GetPublishedImages();
        Assert.Empty(Assert.IsType<List<PublicGalleryImageDto>>(
            Assert.IsType<OkObjectResult>(publicAfterUnpublish).Value));

        var delete = await adminController.DeleteImage(row.ImageID);
        Assert.IsType<OkObjectResult>(delete);
        Assert.Empty(await context.GalleryImages.ToListAsync());
        Assert.Single(storage.Deleted);
    }

    [Fact]
    public async Task PublicStats_ResolvesSystemCountsAndCustomValues_AndAdminValidates()
    {
        await using var context = TestSupport.CreateContext();
        var approvedOrg = TestSupport.CreateOrganization("Approved Org");
        var pendingOrg = TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending);
        var activePlayer = TestSupport.CreatePlayer("p1", "p1@example.com");
        activePlayer.MembershipStatus = "Active";
        var inactivePlayer = TestSupport.CreatePlayer("p2", "p2@example.com");
        inactivePlayer.MembershipStatus = "Expired";
        var coach = TestSupport.CreateCoach("c1", "c1@example.com");
        context.AddRange(approvedOrg, pendingOrg, activePlayer, inactivePlayer, coach);
        context.Tournaments.AddRange(
            TestSupport.CreateEvent("Published Event 1", startDate: new DateTime(2027, 1, 1)),
            TestSupport.CreateEvent("Published Event 2", startDate: new DateTime(2025, 1, 1)),
            TestSupport.CreateEvent("Draft Event", status: ContentStatuses.Draft));
        context.News.Add(TestSupport.CreateNewsItem("Published News"));
        context.GalleryImages.AddRange(
            new GalleryImage { Title = "A", AltText = "A", ImageUrl = "https://example.com/a.png", Status = ContentStatuses.Published },
            new GalleryImage { Title = "B", AltText = "B", ImageUrl = "https://example.com/b.png", Status = ContentStatuses.Draft });
        context.PublicStatistics.AddRange(
            new PublicStatistic { Label = "Organizations", Source = StatisticSources.Organizations, SortOrder = 1, Status = ContentStatuses.Published },
            new PublicStatistic { Label = "Players", Source = StatisticSources.Players, SortOrder = 2, Status = ContentStatuses.Published },
            new PublicStatistic { Label = "Events", Source = StatisticSources.Events, SortOrder = 3, Status = ContentStatuses.Published },
            new PublicStatistic { Label = "Countries", Source = StatisticSources.Custom, CustomValue = "60", Suffix = "+", SortOrder = 4, Status = ContentStatuses.Published },
            new PublicStatistic { Label = "Hidden", Source = StatisticSources.News, SortOrder = 5, Status = ContentStatuses.Draft });
        await context.SaveChangesAsync();

        var publicController = TestSupport.CreatePublicController(context);
        var statsResult = await publicController.GetPublicStats();
        var stats = Assert.IsType<PublicStatsResponseDto>(Assert.IsType<OkObjectResult>(statsResult).Value);
        Assert.Equal(2, stats.Counts.Organizations);
        Assert.Equal(1, stats.Counts.ApprovedOrganizations);
        Assert.Equal(2, stats.Counts.Players);
        Assert.Equal(1, stats.Counts.Coaches);
        Assert.Equal(2, stats.Counts.Events);
        Assert.Equal(1, stats.Counts.News);
        Assert.Equal(1, stats.Counts.GalleryImages);
        Assert.Equal(4, stats.Statistics.Count);
        Assert.Equal("1", stats.Statistics[0].Value);
        Assert.Equal("2", stats.Statistics[1].Value);
        Assert.Equal("2", stats.Statistics[2].Value);
        Assert.Equal("60", stats.Statistics[3].Value);
        Assert.Equal("+", stats.Statistics[3].Suffix);

        var adminController = TestSupport.CreateContentStatsController(context);
        var invalidSource = await adminController.CreateStatistic(new PublicStatisticRequestDto
        {
            Label = "Bad", Source = "NotARealSource"
        });
        Assert.IsType<BadRequestObjectResult>(invalidSource);

        var missingCustom = await adminController.CreateStatistic(new PublicStatisticRequestDto
        {
            Label = "Bad", Source = StatisticSources.Custom
        });
        Assert.IsType<BadRequestObjectResult>(missingCustom);

        var created = await adminController.CreateStatistic(new PublicStatisticRequestDto
        {
            Label = "Gallery",
            Source = StatisticSources.GalleryImages,
            Status = "Published",
            SortOrder = 6
        });
        var createdDto = Assert.IsType<PublicStatisticAdminDto>(
            Assert.IsType<CreatedAtActionResult>(created).Value);
        Assert.Equal("1", createdDto.ResolvedValue);
        Assert.Equal(StatisticSources.GalleryImages, createdDto.Source);
    }

    [Fact]
    public async Task ContentMedia_UploadsImageToStorageAndRejectsInvalidFile()
    {
        var storage = new FakeGalleryImageStorage();
        var controller = TestSupport.CreateContentMediaController(storage);

        var result = await controller.UploadImage(
            TestSupport.File("cover.png", "image/png", TestSupport.PngBytes()));
        var ok = Assert.IsType<OkObjectResult>(result);
        var json = TestSupport.Json(JsonSerializer.Serialize(
            ok.Value,
            new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        Assert.Contains("blob.example.test", json.GetProperty("url").GetString());
        var stored = Assert.Single(storage.Objects);
        Assert.StartsWith("content/", stored.Key);

        var invalid = await controller.UploadImage(
            TestSupport.File("cover.png", "image/png", System.Text.Encoding.ASCII.GetBytes("not an image")));
        Assert.IsType<BadRequestObjectResult>(invalid);
    }

    [Fact]
    public async Task Contact_SubmitInquiryStoresDefaultStatus_AndAdminManagesInbox()
    {
        await using var context = TestSupport.CreateContext();
        var newStatus = TestSupport.CreateContentOption(ContentOptionScopes.InquiryStatus, "New", "new", 1, "#1d4ed8");
        var inProgress = TestSupport.CreateContentOption(ContentOptionScopes.InquiryStatus, "In Progress", "in-progress", 2, "#b45309");
        context.ContentOptions.AddRange(newStatus, inProgress);
        await context.SaveChangesAsync();

        var contactController = TestSupport.CreateContactController(context);
        var submitted = await contactController.SubmitInquiry(new ContactInquiryRequestDto
        {
            Name = "  Maria Santos ",
            Email = "maria@example.com",
            Phone = "09123456789",
            Subject = "Partnership inquiry",
            Message = "We would like to partner with PRBA."
        });
        var created = Assert.IsType<ObjectResult>(submitted);
        Assert.Equal(201, created.StatusCode);

        var inquiry = await context.ContactInquiries.Include(i => i.StatusOption).SingleAsync();
        Assert.Equal("Maria Santos", inquiry.Name);
        Assert.Equal(newStatus.OptionID, inquiry.StatusOptionID);
        Assert.Equal("New", inquiry.StatusOption!.Name);

        var invalidEmail = await contactController.SubmitInquiry(new ContactInquiryRequestDto
        {
            Name = "Test",
            Email = "not-an-email",
            Subject = "Hello",
            Message = "Message"
        });
        Assert.IsType<BadRequestObjectResult>(invalidEmail);

        var honeypot = await contactController.SubmitInquiry(new ContactInquiryRequestDto
        {
            Name = "Bot",
            Email = "bot@example.com",
            Subject = "Spam",
            Message = "Spam",
            Website = "https://spam.example"
        });
        Assert.IsType<BadRequestObjectResult>(honeypot);

        var adminController = TestSupport.CreateContentContactController(context);
        var list = await adminController.GetInquiries();
        var inbox = Assert.IsType<ContactInquiryListResponseDto>(Assert.IsType<OkObjectResult>(list).Value);
        Assert.Equal(1, inbox.Total);
        Assert.Equal(2, inbox.StatusCounts.Count);

        var update = await adminController.UpdateInquiry(inquiry.InquiryID, new ContactInquiryUpdateDto
        {
            StatusOptionID = inProgress.OptionID,
            AdminNotes = "Replied by email"
        });
        var updatedDto = Assert.IsType<ContactInquiryAdminDto>(Assert.IsType<OkObjectResult>(update).Value);
        Assert.Equal("In Progress", updatedDto.StatusName);
        Assert.Equal("Replied by email", updatedDto.AdminNotes);
        Assert.Equal("super@example.com", updatedDto.HandledBy);
    }

    [Fact]
    public async Task ContactChannels_AdminCrudAndPublicVisibility()
    {
        await using var context = TestSupport.CreateContext();
        var adminController = TestSupport.CreateContentContactController(context);

        var invalidLink = await adminController.CreateChannel(new ContactChannelRequestDto
        {
            Label = "Bad",
            Value = "Bad",
            Link = "javascript:alert(1)"
        });
        Assert.IsType<BadRequestObjectResult>(invalidLink);

        var created = await adminController.CreateChannel(new ContactChannelRequestDto
        {
            Label = "Email",
            Value = "info@example.com",
            Link = "mailto:info@example.com",
            Icon = "mail",
            DisplayType = "Card",
            Status = "Published",
            SortOrder = 1
        });
        var createdDto = Assert.IsType<ContactChannelAdminDto>(
            Assert.IsType<CreatedAtActionResult>(created).Value);

        var draft = await adminController.CreateChannel(new ContactChannelRequestDto
        {
            Label = "Map",
            Value = "Map",
            Link = "https://maps.example.com/embed",
            Icon = "map-pin",
            DisplayType = "Map",
            Status = "Draft"
        });
        Assert.IsType<CreatedAtActionResult>(draft);

        var publicController = TestSupport.CreatePublicController(context);
        var publicResult = await publicController.GetPublicContactChannels();
        var publicChannels = Assert.IsType<List<PublicContactChannelDto>>(
            Assert.IsType<OkObjectResult>(publicResult).Value);
        var only = Assert.Single(publicChannels);
        Assert.Equal(createdDto.ChannelID, only.ChannelID);
        Assert.Equal("Email", only.Label);
    }

    [Fact]
    public async Task ReportsSummary_ReturnsRealAggregates()
    {
        await using var context = TestSupport.CreateContext();
        var org = TestSupport.CreateOrganization("Approved Org");
        var pendingOrg = TestSupport.CreateOrganization("Pending Org", OrganizationStatuses.Pending);
        var player = TestSupport.CreatePlayer("p1", "p1@example.com");
        var coach = TestSupport.CreateCoach("c1", "c1@example.com");
        var team = TestSupport.CreateTeam("Team A");
        var eventEntity = TestSupport.CreateEvent("Published Event", startDate: new DateTime(2027, 1, 1));
        var news = TestSupport.CreateNewsItem("Published News");
        var statusOption = TestSupport.CreateContentOption(ContentOptionScopes.InquiryStatus, "New", "new");
        context.AddRange(org, pendingOrg, player, coach, team, eventEntity, news, statusOption);
        context.Applications.Add(new Application
        {
            Type = ApplicationTypes.Player,
            ApplicantFirebaseUid = "uid-1",
            ApplicantEmail = "applicant@example.com",
            Status = ApplicationStatuses.Submitted,
            PayloadJson = "{}",
            CreatedAt = new DateTime(2026, 1, 2),
            UpdatedAt = new DateTime(2026, 1, 2)
        });
        context.GalleryImages.Add(new GalleryImage
        {
            Title = "Photo",
            AltText = "Photo",
            ImageUrl = "https://example.com/photo.png",
            Status = ContentStatuses.Published
        });
        await context.SaveChangesAsync();
        context.ContactInquiries.Add(new ContactInquiry
        {
            Name = "Visitor",
            Email = "visitor@example.com",
            Subject = "Hello",
            Message = "Message",
            StatusOptionID = statusOption.OptionID,
            CreatedAt = new DateTime(2026, 1, 3),
            UpdatedAt = new DateTime(2026, 1, 3)
        });
        context.EventRegistrations.Add(new EventRegistration
        {
            TournamentID = eventEntity.TournamentID!.Value,
            OrganizationID = org.OrganizationID,
            StatusOptionID = statusOption.OptionID
        });
        await context.SaveChangesAsync();

        var controller = TestSupport.CreateReportsController(context);
        var result = await controller.GetSummary();
        var summary = Assert.IsType<ReportSummaryDto>(Assert.IsType<OkObjectResult>(result).Value);

        Assert.Equal(2, summary.Counts.TotalOrganizations);
        Assert.Equal(1, summary.Counts.ApprovedOrganizations);
        Assert.Equal(1, summary.Counts.PendingOrganizations);
        Assert.Equal(1, summary.Counts.TotalPlayers);
        Assert.Equal(1, summary.Counts.TotalCoaches);
        Assert.Equal(1, summary.Counts.TotalTeams);
        Assert.Equal(1, summary.Counts.TotalEvents);
        Assert.Equal(1, summary.Counts.PublishedEvents);
        Assert.Equal(1, summary.Counts.UpcomingEvents);
        Assert.Equal(1, summary.Counts.TotalNews);
        Assert.Equal(1, summary.Counts.PublishedNews);
        Assert.Equal(1, summary.Counts.TotalGalleryImages);
        Assert.Equal(1, summary.Counts.PublishedGalleryImages);
        Assert.Equal(1, summary.Counts.TotalApplications);
        Assert.Equal(1, summary.Counts.PendingApplications);
        Assert.Equal(1, summary.Counts.TotalInquiries);
        Assert.Equal(1, summary.Counts.TotalEventRegistrations);
        Assert.NotEmpty(summary.RecentActivity);
    }
}
