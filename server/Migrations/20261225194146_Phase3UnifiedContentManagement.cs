using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace server.Migrations
{
    /// <inheritdoc />
    public partial class Phase3UnifiedContentManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "TournamentType",
                table: "Tournaments",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(20)",
                oldMaxLength: 20);

            migrationBuilder.AlterColumn<string>(
                name: "TournamentName",
                table: "Tournaments",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "Location",
                table: "Tournaments",
                type: "nvarchar(250)",
                maxLength: 250,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CategoryID",
                table: "Tournaments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreatedBy",
                table: "Tournaments",
                type: "nvarchar(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "Tournaments",
                type: "nvarchar(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "EndDate",
                table: "Tournaments",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImageUrl",
                table: "Tournaments",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "Tournaments",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "RegistrationDeadline",
                table: "Tournaments",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RegistrationEnabled",
                table: "Tournaments",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "StartDate",
                table: "Tournaments",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "Tournaments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Draft");

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "Tournaments",
                type: "datetime2",
                nullable: false,
                defaultValueSql: "GETUTCDATE()");

            migrationBuilder.AlterColumn<string>(
                name: "Headline",
                table: "News",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(128)",
                oldMaxLength: 128);

            migrationBuilder.AddColumn<string>(
                name: "Author",
                table: "News",
                type: "nvarchar(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CategoryID",
                table: "News",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreatedBy",
                table: "News",
                type: "nvarchar(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Excerpt",
                table: "News",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImageUrl",
                table: "News",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFeatured",
                table: "News",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "News",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "News",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Draft");

            migrationBuilder.CreateTable(
                name: "ContactChannels",
                columns: table => new
                {
                    ChannelID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Label = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Value = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    Link = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Icon = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    DisplayType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContactChannels", x => x.ChannelID);
                });

            migrationBuilder.CreateTable(
                name: "ContentOptions",
                columns: table => new
                {
                    OptionID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Scope = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Slug = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Color = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContentOptions", x => x.OptionID);
                });

            migrationBuilder.CreateTable(
                name: "PublicStatistics",
                columns: table => new
                {
                    StatisticID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Label = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Description = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: true),
                    Source = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    CustomValue = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    Suffix = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    Icon = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PublicStatistics", x => x.StatisticID);
                });

            migrationBuilder.CreateTable(
                name: "ContactInquiries",
                columns: table => new
                {
                    InquiryID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Phone = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    Subject = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    Message = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    StatusOptionID = table.Column<int>(type: "int", nullable: true),
                    AdminNotes = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    HandledBy = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    HandledAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContactInquiries", x => x.InquiryID);
                    table.ForeignKey(
                        name: "FK_ContactInquiries_ContentOptions_StatusOptionID",
                        column: x => x.StatusOptionID,
                        principalTable: "ContentOptions",
                        principalColumn: "OptionID",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "EventRegistrations",
                columns: table => new
                {
                    RegistrationID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TournamentID = table.Column<int>(type: "int", nullable: false),
                    OrganizationID = table.Column<int>(type: "int", nullable: false),
                    StatusOptionID = table.Column<int>(type: "int", nullable: true),
                    Notes = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    RegisteredBy = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    RegisteredAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ReviewedBy = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ReviewRemarks = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EventRegistrations", x => x.RegistrationID);
                    table.ForeignKey(
                        name: "FK_EventRegistrations_ContentOptions_StatusOptionID",
                        column: x => x.StatusOptionID,
                        principalTable: "ContentOptions",
                        principalColumn: "OptionID",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_EventRegistrations_Organizations_OrganizationID",
                        column: x => x.OrganizationID,
                        principalTable: "Organizations",
                        principalColumn: "OrganizationID",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_EventRegistrations_Tournaments_TournamentID",
                        column: x => x.TournamentID,
                        principalTable: "Tournaments",
                        principalColumn: "TournamentID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "GalleryImages",
                columns: table => new
                {
                    ImageID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Caption = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    AltText = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                    ImageUrl = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    StoragePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    ContentType = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ByteSize = table.Column<long>(type: "bigint", nullable: false),
                    CategoryID = table.Column<int>(type: "int", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    UploadedBy = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    UploadedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GalleryImages", x => x.ImageID);
                    table.ForeignKey(
                        name: "FK_GalleryImages_ContentOptions_CategoryID",
                        column: x => x.CategoryID,
                        principalTable: "ContentOptions",
                        principalColumn: "OptionID",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "EventRegistrationPlayers",
                columns: table => new
                {
                    RegistrationPlayerID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    RegistrationID = table.Column<int>(type: "int", nullable: false),
                    PlayerUserID = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EventRegistrationPlayers", x => x.RegistrationPlayerID);
                    table.ForeignKey(
                        name: "FK_EventRegistrationPlayers_EventRegistrations_RegistrationID",
                        column: x => x.RegistrationID,
                        principalTable: "EventRegistrations",
                        principalColumn: "RegistrationID",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_EventRegistrationPlayers_Users_PlayerUserID",
                        column: x => x.PlayerUserID,
                        principalTable: "Users",
                        principalColumn: "UserID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Tournaments_CategoryID",
                table: "Tournaments",
                column: "CategoryID");

            migrationBuilder.CreateIndex(
                name: "IX_Tournaments_StartDate",
                table: "Tournaments",
                column: "StartDate");

            migrationBuilder.CreateIndex(
                name: "IX_Tournaments_Status",
                table: "Tournaments",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_News_CategoryID",
                table: "News",
                column: "CategoryID");

            migrationBuilder.CreateIndex(
                name: "IX_News_PublishedAt",
                table: "News",
                column: "PublishedAt");

            migrationBuilder.CreateIndex(
                name: "IX_News_Status",
                table: "News",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_ContactChannels_SortOrder",
                table: "ContactChannels",
                column: "SortOrder");

            migrationBuilder.CreateIndex(
                name: "IX_ContactChannels_Status",
                table: "ContactChannels",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_ContactInquiries_CreatedAt",
                table: "ContactInquiries",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_ContactInquiries_Email",
                table: "ContactInquiries",
                column: "Email");

            migrationBuilder.CreateIndex(
                name: "IX_ContactInquiries_StatusOptionID",
                table: "ContactInquiries",
                column: "StatusOptionID");

            migrationBuilder.CreateIndex(
                name: "IX_ContentOptions_Scope",
                table: "ContentOptions",
                column: "Scope");

            migrationBuilder.CreateIndex(
                name: "IX_ContentOptions_Scope_Name",
                table: "ContentOptions",
                columns: new[] { "Scope", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ContentOptions_Scope_Slug",
                table: "ContentOptions",
                columns: new[] { "Scope", "Slug" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EventRegistrationPlayers_PlayerUserID",
                table: "EventRegistrationPlayers",
                column: "PlayerUserID");

            migrationBuilder.CreateIndex(
                name: "IX_EventRegistrationPlayers_RegistrationID_PlayerUserID",
                table: "EventRegistrationPlayers",
                columns: new[] { "RegistrationID", "PlayerUserID" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EventRegistrations_OrganizationID",
                table: "EventRegistrations",
                column: "OrganizationID");

            migrationBuilder.CreateIndex(
                name: "IX_EventRegistrations_StatusOptionID",
                table: "EventRegistrations",
                column: "StatusOptionID");

            migrationBuilder.CreateIndex(
                name: "IX_EventRegistrations_TournamentID_OrganizationID",
                table: "EventRegistrations",
                columns: new[] { "TournamentID", "OrganizationID" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_GalleryImages_CategoryID",
                table: "GalleryImages",
                column: "CategoryID");

            migrationBuilder.CreateIndex(
                name: "IX_GalleryImages_SortOrder",
                table: "GalleryImages",
                column: "SortOrder");

            migrationBuilder.CreateIndex(
                name: "IX_GalleryImages_Status",
                table: "GalleryImages",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_PublicStatistics_SortOrder",
                table: "PublicStatistics",
                column: "SortOrder");

            migrationBuilder.CreateIndex(
                name: "IX_PublicStatistics_Status",
                table: "PublicStatistics",
                column: "Status");

            migrationBuilder.AddForeignKey(
                name: "FK_News_ContentOptions_CategoryID",
                table: "News",
                column: "CategoryID",
                principalTable: "ContentOptions",
                principalColumn: "OptionID",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Tournaments_ContentOptions_CategoryID",
                table: "Tournaments",
                column: "CategoryID",
                principalTable: "ContentOptions",
                principalColumn: "OptionID",
                onDelete: ReferentialAction.SetNull);

            // Existing events/news were public before publishing fields existed;
            // keep them visible after the migration and seed editable defaults.
            migrationBuilder.Sql(@"
UPDATE [Tournaments]
SET [Status] = 'Published',
    [PublishedAt] = COALESCE([DateCreated], GETUTCDATE()),
    [UpdatedAt] = COALESCE([DateCreated], GETUTCDATE());

UPDATE [News]
SET [Status] = 'Published',
    [PublishedAt] = COALESCE([CreatedAt], GETUTCDATE());

INSERT INTO [ContentOptions] ([Scope], [Name], [Slug], [Description], [Color], [SortOrder], [IsActive], [CreatedAt], [UpdatedAt])
VALUES
('EventCategory', N'Tournament', 'tournament', N'Competitive Roll Ball tournaments and cups.', '#1d4ed8', 1, 1, GETUTCDATE(), GETUTCDATE()),
('EventCategory', N'Clinic', 'clinic', N'Skills clinics and introductory sessions.', '#0f766e', 2, 1, GETUTCDATE(), GETUTCDATE()),
('EventCategory', N'Seminar', 'seminar', N'Coaching, officiating, and development seminars.', '#7c3aed', 3, 1, GETUTCDATE(), GETUTCDATE()),
('EventCategory', N'Tryout', 'tryout', N'National team tryouts and selection camps.', '#b45309', 4, 1, GETUTCDATE(), GETUTCDATE()),
('EventCategory', N'Community Event', 'community-event', N'Grassroots and community Roll Ball activities.', '#be123c', 5, 1, GETUTCDATE(), GETUTCDATE()),
('NewsCategory', N'Announcement', 'announcement', N'Official PRBA announcements.', '#1d4ed8', 1, 1, GETUTCDATE(), GETUTCDATE()),
('NewsCategory', N'News', 'news', N'General PRBA news updates.', '#0f766e', 2, 1, GETUTCDATE(), GETUTCDATE()),
('NewsCategory', N'Event Recap', 'event-recap', N'Recaps and results from PRBA events.', '#7c3aed', 3, 1, GETUTCDATE(), GETUTCDATE()),
('NewsCategory', N'Recognition', 'recognition', N'Awards, citations, and recognitions.', '#b45309', 4, 1, GETUTCDATE(), GETUTCDATE()),
('NewsCategory', N'Media Feature', 'media-feature', N'Television, radio, and online features.', '#be123c', 5, 1, GETUTCDATE(), GETUTCDATE()),
('GalleryCategory', N'General', 'general', N'General PRBA gallery images.', '#1d4ed8', 1, 1, GETUTCDATE(), GETUTCDATE()),
('GalleryCategory', N'Events', 'events', N'Images from tournaments and events.', '#0f766e', 2, 1, GETUTCDATE(), GETUTCDATE()),
('GalleryCategory', N'Training', 'training', N'Training sessions and camps.', '#7c3aed', 3, 1, GETUTCDATE(), GETUTCDATE()),
('GalleryCategory', N'Community', 'community', N'Community and grassroots activities.', '#b45309', 4, 1, GETUTCDATE(), GETUTCDATE()),
('InquiryStatus', N'New', 'new', N'Newly submitted inquiry.', '#1d4ed8', 1, 1, GETUTCDATE(), GETUTCDATE()),
('InquiryStatus', N'In Progress', 'in-progress', N'Inquiry is being handled.', '#b45309', 2, 1, GETUTCDATE(), GETUTCDATE()),
('InquiryStatus', N'Resolved', 'resolved', N'Inquiry has been resolved.', '#0f766e', 3, 1, GETUTCDATE(), GETUTCDATE()),
('InquiryStatus', N'Archived', 'archived', N'Inquiry archived for record keeping.', '#64748b', 4, 1, GETUTCDATE(), GETUTCDATE()),
('EventRegistrationStatus', N'Pending', 'pending', N'Registration awaiting review.', '#b45309', 1, 1, GETUTCDATE(), GETUTCDATE()),
('EventRegistrationStatus', N'Approved', 'approved', N'Registration approved.', '#0f766e', 2, 1, GETUTCDATE(), GETUTCDATE()),
('EventRegistrationStatus', N'Rejected', 'rejected', N'Registration rejected.', '#be123c', 3, 1, GETUTCDATE(), GETUTCDATE()),
('EventRegistrationStatus', N'Withdrawn', 'withdrawn', N'Registration withdrawn.', '#64748b', 4, 1, GETUTCDATE(), GETUTCDATE());

INSERT INTO [PublicStatistics] ([Label], [Description], [Source], [CustomValue], [Suffix], [Icon], [SortOrder], [Status], [PublishedAt], [CreatedBy], [CreatedAt], [UpdatedAt])
VALUES
(N'Organizations', N'Approved PRBA-affiliated organizations', 'Organizations', NULL, NULL, 'building', 1, 'Published', GETUTCDATE(), 'system', GETUTCDATE(), GETUTCDATE()),
(N'Players', N'Registered player records', 'Players', NULL, NULL, 'users', 2, 'Published', GETUTCDATE(), 'system', GETUTCDATE(), GETUTCDATE()),
(N'Coaches', N'Registered coaches', 'Coaches', NULL, NULL, 'award', 3, 'Published', GETUTCDATE(), 'system', GETUTCDATE(), GETUTCDATE()),
(N'Events', N'Published events', 'Events', NULL, NULL, 'calendar', 4, 'Published', GETUTCDATE(), 'system', GETUTCDATE(), GETUTCDATE());

INSERT INTO [ContactChannels] ([Label], [Value], [Link], [Icon], [DisplayType], [Status], [PublishedAt], [SortOrder], [CreatedAt], [UpdatedAt])
VALUES
(N'Email', N'phil.rollball.fed.021023@gmail.com', N'mailto:phil.rollball.fed.021023@gmail.com', 'mail', 'Card', 'Published', GETUTCDATE(), 1, GETUTCDATE(), GETUTCDATE()),
(N'Email', N'rollball.pilipinas0525@gmail.com', N'mailto:rollball.pilipinas0525@gmail.com', 'mail', 'Card', 'Published', GETUTCDATE(), 2, GETUTCDATE(), GETUTCDATE()),
(N'Location', N'Metro Manila, Philippines', NULL, 'map-pin', 'Card', 'Published', GETUTCDATE(), 3, GETUTCDATE(), GETUTCDATE()),
(N'Facebook', N'Philippine Roll Ball Association', N'https://www.facebook.com/philippinerollballassociation', 'facebook', 'Card', 'Published', GETUTCDATE(), 4, GETUTCDATE(), GETUTCDATE()),
(N'Location Map', N'PRBA Location Map', N'https://www.google.com/maps?ll=14.702275,121.471471&z=13&t=m&hl=en-US&gl=US&mapclient=embed&cid=18412946883158036198&output=embed', 'map-pin', 'Map', 'Published', GETUTCDATE(), 5, GETUTCDATE(), GETUTCDATE());

DECLARE @EventTournament INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'EventCategory' AND [Slug] = 'tournament');
DECLARE @EventSeminar INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'EventCategory' AND [Slug] = 'seminar');
DECLARE @EventTryout INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'EventCategory' AND [Slug] = 'tryout');

IF NOT EXISTS (SELECT 1 FROM [Tournaments])
BEGIN
    INSERT INTO [Tournaments] ([TournamentName], [Description], [StartDate], [EndDate], [DateCreated], [Duration], [Location], [TournamentType], [ImageUrl], [CategoryID], [Status], [PublishedAt], [RegistrationEnabled], [RegistrationDeadline], [CreatedBy], [UpdatedAt])
    VALUES
    (N'PRBA National Games (Tentative)', N'The PRBA National Games will be hosted by the Coron Roll Ball Association in Coron, Palawan.', '2026-10-23T00:00:00', '2026-10-24T00:00:00', GETUTCDATE(), NULL, N'Coron, Palawan', N'Tournament', N'/content/events/coron_skaters.jpg', @EventTournament, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE()),
    (N'Coaching for Coaches', N'PRBA will hold a sports seminar focused on Roll Ball to enhance coaches'' technical skills.', '2026-09-18T00:00:00', '2026-09-20T00:00:00', GETUTCDATE(), NULL, N'Quezon City', N'Seminar', N'/content/events/tog.jpg', @EventSeminar, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE()),
    (N'Luzon Roll Ball Friendship Cup 2026', N'Regional champions from across the country converge at Silvina Court, Quezon City for the biggest domestic Roll Ball tournament of the year.', '2026-06-27T00:00:00', '2026-06-27T00:00:00', GETUTCDATE(), NULL, N'Silvina, Quezon City', N'Tournament', N'/content/events/lrbfc_concluded.png', @EventTournament, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE()),
    (N'First Luzon Roll Ball Cup — Opening Rounds', N'The opening rounds of the first-ever Luzon Roll Ball Cup wrapped up with strong showings from CRBA, URS RBA, and Lingayen Roll Ball.', '2026-06-15T00:00:00', '2026-06-15T00:00:00', GETUTCDATE(), NULL, N'Metro Manila, Philippines', N'Tournament', N'/content/events/herobg2.jpg', @EventTournament, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE()),
    (N'7th Roll Ball World Cup', N'Team Philippines proudly represented the country at the 7th Roll Ball World Cup held in Dubai, UAE.', '2025-12-23T00:00:00', '2025-12-23T00:00:00', GETUTCDATE(), NULL, N'Dubai, UAE', N'Tournament', N'/content/events/hero-bg.jpg', @EventTournament, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE()),
    (N'PRBA Tryouts', N'Elite athletes gathered for intensive tryouts and a training camp as part of PRBA''s national team program.', '2026-09-10T00:00:00', '2026-09-24T00:00:00', GETUTCDATE(), NULL, N'Quezon City', N'Tryout', N'/content/events/tryout.jpg', @EventTryout, 'Published', GETUTCDATE(), 1, NULL, 'system', GETUTCDATE());
END

DECLARE @NewsAnnouncement INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'NewsCategory' AND [Slug] = 'announcement');
DECLARE @NewsGeneral INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'NewsCategory' AND [Slug] = 'news');
DECLARE @NewsRecap INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'NewsCategory' AND [Slug] = 'event-recap');
DECLARE @NewsRecognition INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'NewsCategory' AND [Slug] = 'recognition');
DECLARE @NewsMedia INT = (SELECT TOP 1 [OptionID] FROM [ContentOptions] WHERE [Scope] = 'NewsCategory' AND [Slug] = 'media-feature');

IF NOT EXISTS (SELECT 1 FROM [News])
BEGIN
    INSERT INTO [News] ([Headline], [Excerpt], [Body], [ImageUrl], [CategoryID], [Status], [PublishedAt], [Author], [CreatedBy], [IsFeatured], [CreatedAt], [UpdatedAt])
    VALUES
    (N'Luzon Roll Ball Friendship Cup, Featured on PTV Sports', NULL, N'The concluded Luzon Roll Ball Friendship Cup — the first Roll Ball tournament hosted by PRBA — was featured on PTV Sports in recognition of this remarkable achievement.', N'/content/news/featured_lrbfc.png', @NewsMedia, 'Published', '2026-07-03T00:00:00', N'PRBA', 'system', 1, '2026-07-03T00:00:00', GETUTCDATE()),
    (N'Philippine Sports Commission (PSC) Awarding', NULL, N'The Philippine Roll Ball Association, Inc. (PRBA) proudly recognizes and awards the athletes who represented the Philippines in the 4th Asian Roll Ball Championship and the 7th Roll Ball World Cup 2025.', N'/content/news/psc_award.jpg', @NewsRecognition, 'Published', '2026-06-18T00:00:00', N'PRBA', 'system', 0, '2026-06-18T00:00:00', GETUTCDATE()),
    (N'Courtesy Call with PSC Executive Director', NULL, N'PRBA conducted a courtesy call with Philippine Sports Commission (PSC) Executive Director Atty. Guillermo Iroy to discuss initiatives and opportunities for the continued growth and development of Roll Ball and other roller skating sports in the Philippines.', N'/content/news/courtesy_call.jpg', @NewsGeneral, 'Published', '2026-06-18T00:00:00', N'PRBA', 'system', 0, '2026-06-18T00:00:00', GETUTCDATE()),
    (N'First Luzon Roll Ball Cup Opened!', NULL, N'The first-ever Luzon Roll Ball Cup has been opened by PRBA, inviting various Roll Ball Associations including CRBA, URS RBA, and Lingayen Roll Ball.', N'/content/news/first_friendship_cup.jpg', @NewsGeneral, 'Published', '2026-06-15T00:00:00', N'PRBA', 'system', 0, '2026-06-15T00:00:00', GETUTCDATE()),
    (N'MOA Signing at Silvina Court', NULL, N'The Philippine Roll Ball Association (PRBA) successfully signed a Memorandum of Agreement with the Silvina Village Homeowners Association Inc. in collaboration with URS RBA.', N'/content/news/silvina_moa_signing.jpg', @NewsGeneral, 'Published', '2026-06-02T00:00:00', N'PRBA', 'system', 0, '2026-06-02T00:00:00', GETUTCDATE()),
    (N'Lingayen Roll Ball Unlocked!', NULL, N'PRBA, together with URS RBA and Coron RBA, traveled to Pangasinan to introduce Roll Ball to the local skating community.', N'/content/news/welcome_lingayen.png', @NewsGeneral, 'Published', '2026-05-07T00:00:00', N'PRBA', 'system', 0, '2026-05-07T00:00:00', GETUTCDATE()),
    (N'Palawan Roll Ball Association Unlocked!', NULL, N'PRBA, led by Ptr. Tony Ortega, formally recognized the newly established Coron Roll Ball Association from the Coron Skaters Club.', N'/content/news/coron_skaters.jpg', @NewsGeneral, 'Published', '2026-04-01T00:00:00', N'PRBA', 'system', 0, '2026-04-01T00:00:00', GETUTCDATE()),
    (N'7th Roll Ball World Cup in Dubai, UAE', NULL, N'The Philippine Roll Ball Association, Inc. (PRBA) proudly represented the Philippines as the national team competed in the 7th Roll Ball World Cup held in Dubai, UAE.', N'/content/news/dubai.jpg', @NewsRecap, 'Published', '2025-12-23T00:00:00', N'PRBA', 'system', 0, '2025-12-23T00:00:00', GETUTCDATE()),
    (N'Philippine Roll Ball Association, Featured on Larong Pinoy', NULL, N'The Philippine Roll Ball Association, Inc. (PRBA) proudly introduced the sport to a national sports news channel.', N'/content/news/larong_pinoy.png', @NewsMedia, 'Published', '2025-09-14T00:00:00', N'PRBA', 'system', 0, '2025-09-14T00:00:00', GETUTCDATE()),
    (N'National Team Training Camp kicks off in Doña Petrona, Quezon City', NULL, N'Elite athletes from across the country gathered for intensive training sessions ahead of the 7th Roll Ball World Cup.', N'/content/news/training_dona.png', @NewsAnnouncement, 'Published', '2024-10-24T00:00:00', N'PRBA', 'system', 0, '2024-10-24T00:00:00', GETUTCDATE()),
    (N'PRBA, Featured in Official Philippine TV Program AHA', NULL, N'Alongside new and long-time members, PRBA continues to promote the sport by introducing Roll Ball on GMA Network''s program AHA.', N'/content/news/aha.png', @NewsMedia, 'Published', '2023-09-20T00:00:00', N'PRBA', 'system', 0, '2023-09-20T00:00:00', GETUTCDATE());
END
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_News_ContentOptions_CategoryID",
                table: "News");

            migrationBuilder.DropForeignKey(
                name: "FK_Tournaments_ContentOptions_CategoryID",
                table: "Tournaments");

            migrationBuilder.DropTable(
                name: "ContactChannels");

            migrationBuilder.DropTable(
                name: "ContactInquiries");

            migrationBuilder.DropTable(
                name: "EventRegistrationPlayers");

            migrationBuilder.DropTable(
                name: "GalleryImages");

            migrationBuilder.DropTable(
                name: "PublicStatistics");

            migrationBuilder.DropTable(
                name: "EventRegistrations");

            migrationBuilder.DropTable(
                name: "ContentOptions");

            migrationBuilder.DropIndex(
                name: "IX_Tournaments_CategoryID",
                table: "Tournaments");

            migrationBuilder.DropIndex(
                name: "IX_Tournaments_StartDate",
                table: "Tournaments");

            migrationBuilder.DropIndex(
                name: "IX_Tournaments_Status",
                table: "Tournaments");

            migrationBuilder.DropIndex(
                name: "IX_News_CategoryID",
                table: "News");

            migrationBuilder.DropIndex(
                name: "IX_News_PublishedAt",
                table: "News");

            migrationBuilder.DropIndex(
                name: "IX_News_Status",
                table: "News");

            migrationBuilder.DropColumn(
                name: "CategoryID",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "CreatedBy",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "EndDate",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "ImageUrl",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "RegistrationDeadline",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "RegistrationEnabled",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "StartDate",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "Author",
                table: "News");

            migrationBuilder.DropColumn(
                name: "CategoryID",
                table: "News");

            migrationBuilder.DropColumn(
                name: "CreatedBy",
                table: "News");

            migrationBuilder.DropColumn(
                name: "Excerpt",
                table: "News");

            migrationBuilder.DropColumn(
                name: "ImageUrl",
                table: "News");

            migrationBuilder.DropColumn(
                name: "IsFeatured",
                table: "News");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "News");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "News");

            migrationBuilder.AlterColumn<string>(
                name: "TournamentType",
                table: "Tournaments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100);

            migrationBuilder.AlterColumn<string>(
                name: "TournamentName",
                table: "Tournaments",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(200)",
                oldMaxLength: 200);

            migrationBuilder.AlterColumn<string>(
                name: "Location",
                table: "Tournaments",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(250)",
                oldMaxLength: 250,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Headline",
                table: "News",
                type: "nvarchar(128)",
                maxLength: 128,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(200)",
                oldMaxLength: 200);
        }
    }
}
