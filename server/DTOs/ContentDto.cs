using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace server.DTOs
{
    public class ContentMetaDto
    {
        public string[] Statuses { get; set; } = Array.Empty<string>();
        public List<ContentOptionScopeDto> OptionScopes { get; set; } = new();
        public List<StatisticSourceDto> StatisticSources { get; set; } = new();
        public List<ContactChannelIconDto> ContactChannelIcons { get; set; } = new();
        public List<ContactChannelDisplayTypeDto> ContactChannelDisplayTypes { get; set; } = new();
    }

    public class ContentOptionScopeDto
    {
        public string Value { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
    }

    public class ContactChannelIconDto
    {
        public string Value { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
    }

    public class ContactChannelDisplayTypeDto
    {
        public string Value { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
    }

    public class ContentOptionRequestDto
    {
        [Required]
        [MaxLength(30)]
        public string Scope { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(100)]
        public string? Slug { get; set; }

        [MaxLength(500)]
        public string? Description { get; set; }

        [MaxLength(20)]
        public string? Color { get; set; }

        public int SortOrder { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class ContentOptionResponseDto
    {
        public int OptionID { get; set; }
        public string Scope { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Color { get; set; }
        public int SortOrder { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    // Events
    public class EventRequestDto
    {
        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(4000)]
        public string? Description { get; set; }

        public int? CategoryID { get; set; }

        [MaxLength(250)]
        public string? Location { get; set; }

        public DateTime? StartDate { get; set; }

        public DateTime? EndDate { get; set; }

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }

        public bool RegistrationEnabled { get; set; } = true;

        public DateTime? RegistrationDeadline { get; set; }

        public int? Duration { get; set; }

        [MaxLength(100)]
        public string? TournamentType { get; set; }
    }

    public class EventStatusUpdateDto
    {
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;
    }

    public class EventAdminResponseDto
    {
        public int EventID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int? CategoryID { get; set; }
        public string? CategoryName { get; set; }
        public string? CategoryColor { get; set; }
        public string? Location { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public DateTime? CreatedAt { get; set; }
        public string? ImageUrl { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime? PublishedAt { get; set; }
        public bool RegistrationEnabled { get; set; }
        public DateTime? RegistrationDeadline { get; set; }
        public int? Duration { get; set; }
        public string? TournamentType { get; set; }
        public string? CreatedBy { get; set; }
        public DateTime UpdatedAt { get; set; }
        public int RegistrationCount { get; set; }
    }

    public class PublicEventDto
    {
        public int EventID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? CategoryName { get; set; }
        public string? CategoryColor { get; set; }
        public string? Location { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public string? ImageUrl { get; set; }
        public DateTime? PublishedAt { get; set; }
        public bool RegistrationEnabled { get; set; }
        public DateTime? RegistrationDeadline { get; set; }
        public bool IsUpcoming { get; set; }
    }

    public class EventRegistrationRequestDto
    {
        public int? OrganizationID { get; set; }

        public List<string>? PlayerUserIDs { get; set; }

        [MaxLength(1000)]
        public string? Notes { get; set; }
    }

    public class EventRegistrationStatusUpdateDto
    {
        public int? StatusOptionID { get; set; }

        [MaxLength(1000)]
        public string? ReviewRemarks { get; set; }
    }

    public class EventRegistrationPlayerDto
    {
        public string UserID { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string? PlayerNumber { get; set; }
    }

    public class EventRegistrationResponseDto
    {
        public int RegistrationID { get; set; }
        public int EventID { get; set; }
        public string EventTitle { get; set; } = string.Empty;
        public int OrganizationID { get; set; }
        public string OrganizationName { get; set; } = string.Empty;
        public int? StatusOptionID { get; set; }
        public string? StatusName { get; set; }
        public string? StatusColor { get; set; }
        public string? Notes { get; set; }
        public string? RegisteredBy { get; set; }
        public DateTime RegisteredAt { get; set; }
        public string? ReviewedBy { get; set; }
        public DateTime? ReviewedAt { get; set; }
        public string? ReviewRemarks { get; set; }
        public DateTime UpdatedAt { get; set; }
        public List<EventRegistrationPlayerDto> Players { get; set; } = new();
    }

    // News
    public class NewsStatusUpdateDto
    {
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;
    }

    public class NewsAdminResponseDto
    {
        public int Id { get; set; }
        public string Headline { get; set; } = string.Empty;
        public string? Excerpt { get; set; }
        public string Body { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public int? CategoryID { get; set; }
        public string? CategoryName { get; set; }
        public string? CategoryColor { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime? PublishedAt { get; set; }
        public string? Author { get; set; }
        public string? CreatedBy { get; set; }
        public bool IsFeatured { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class PublicNewsDto
    {
        public int Id { get; set; }
        public string Headline { get; set; } = string.Empty;
        public string? Excerpt { get; set; }
        public string? Body { get; set; }
        public string? ImageUrl { get; set; }
        public string? CategoryName { get; set; }
        public string? CategoryColor { get; set; }
        public DateTime? PublishedAt { get; set; }
        public string? Author { get; set; }
        public bool IsFeatured { get; set; }
    }

    // Gallery
    public class GalleryUpdateRequestDto
    {
        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Caption { get; set; }

        [Required]
        [MaxLength(250)]
        public string AltText { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? ImageUrl { get; set; }

        public int? CategoryID { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }

        public int SortOrder { get; set; }
    }

    public class GalleryUploadRequestDto
    {
        public IFormFile? File { get; set; }

        [MaxLength(1000)]
        public string? ImageUrl { get; set; }

        [MaxLength(200)]
        public string? Title { get; set; }

        [MaxLength(500)]
        public string? Caption { get; set; }

        [MaxLength(250)]
        public string? AltText { get; set; }

        public int? CategoryID { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }

        public int SortOrder { get; set; }
    }

    public class GalleryStatusUpdateDto
    {
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;
    }

    public class GalleryItemResponseDto
    {
        public int ImageID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Caption { get; set; }
        public string AltText { get; set; } = string.Empty;
        public string ImageUrl { get; set; } = string.Empty;
        public int? CategoryID { get; set; }
        public string? CategoryName { get; set; }
        public string? CategoryColor { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime? PublishedAt { get; set; }
        public int SortOrder { get; set; }
        public string? ContentType { get; set; }
        public long ByteSize { get; set; }
        public string? UploadedBy { get; set; }
        public DateTime UploadedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class PublicGalleryImageDto
    {
        public int ImageID { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string? Caption { get; set; }
        public string AltText { get; set; } = string.Empty;
        public string? CategoryName { get; set; }
        public DateTime UploadedAt { get; set; }
    }

    // Public statistics
    public class StatisticSourceDto
    {
        public string Value { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
    }

    public class PublicStatisticRequestDto
    {
        [Required]
        [MaxLength(100)]
        public string Label { get; set; } = string.Empty;

        [MaxLength(250)]
        public string? Description { get; set; }

        [Required]
        [MaxLength(40)]
        public string Source { get; set; } = string.Empty;

        [MaxLength(50)]
        public string? CustomValue { get; set; }

        [MaxLength(20)]
        public string? Suffix { get; set; }

        [MaxLength(50)]
        public string? Icon { get; set; }

        public int SortOrder { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }
    }

    public class PublicStatisticAdminDto
    {
        public int StatisticID { get; set; }
        public string Label { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string Source { get; set; } = string.Empty;
        public string SourceLabel { get; set; } = string.Empty;
        public string? CustomValue { get; set; }
        public string? Suffix { get; set; }
        public string? Icon { get; set; }
        public int SortOrder { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime? PublishedAt { get; set; }
        public string? CreatedBy { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public string ResolvedValue { get; set; } = string.Empty;
    }

    public class PublicStatisticDto
    {
        public int StatisticID { get; set; }
        public string Label { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string Source { get; set; } = string.Empty;
        public string Value { get; set; } = string.Empty;
        public string? Suffix { get; set; }
        public string? Icon { get; set; }
        public int SortOrder { get; set; }
    }

    public class PublicCountsDto
    {
        public int Organizations { get; set; }
        public int ApprovedOrganizations { get; set; }
        public int Players { get; set; }
        public int Coaches { get; set; }
        public int Events { get; set; }
        public int UpcomingEvents { get; set; }
        public int News { get; set; }
        public int GalleryImages { get; set; }
        public int ActiveMemberships { get; set; }
    }

    public class PublicStatsResponseDto
    {
        public DateTime GeneratedAt { get; set; }
        public PublicCountsDto Counts { get; set; } = new();
        public List<PublicStatisticDto> Statistics { get; set; } = new();
    }

    // Contact
    public class ContactChannelRequestDto
    {
        [Required]
        [MaxLength(100)]
        public string Label { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string Value { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Link { get; set; }

        [MaxLength(50)]
        public string? Icon { get; set; }

        [MaxLength(20)]
        public string? DisplayType { get; set; }

        public int SortOrder { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }
    }

    public class ContactChannelAdminDto
    {
        public int ChannelID { get; set; }
        public string Label { get; set; } = string.Empty;
        public string Value { get; set; } = string.Empty;
        public string? Link { get; set; }
        public string? Icon { get; set; }
        public string DisplayType { get; set; } = string.Empty;
        public int SortOrder { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime? PublishedAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class PublicContactChannelDto
    {
        public int ChannelID { get; set; }
        public string Label { get; set; } = string.Empty;
        public string Value { get; set; } = string.Empty;
        public string? Link { get; set; }
        public string? Icon { get; set; }
        public string DisplayType { get; set; } = string.Empty;
        public int SortOrder { get; set; }
    }

    public class ContactInquiryRequestDto
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [MaxLength(20)]
        public string? Phone { get; set; }

        [Required]
        [MaxLength(150)]
        public string Subject { get; set; } = string.Empty;

        [Required]
        [MaxLength(4000)]
        public string Message { get; set; } = string.Empty;

        // Honeypot field: real users never fill this.
        [MaxLength(200)]
        public string? Website { get; set; }
    }

    public class ContactInquiryUpdateDto
    {
        public int? StatusOptionID { get; set; }

        [MaxLength(2000)]
        public string? AdminNotes { get; set; }
    }

    public class ContactInquiryAdminDto
    {
        public int InquiryID { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public int? StatusOptionID { get; set; }
        public string? StatusName { get; set; }
        public string? StatusColor { get; set; }
        public string? AdminNotes { get; set; }
        public string? HandledBy { get; set; }
        public DateTime? HandledAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class ContactInquiryStatusCountDto
    {
        public int? OptionID { get; set; }
        public string Label { get; set; } = string.Empty;
        public string? Color { get; set; }
        public int Count { get; set; }
    }

    public class ContactInquiryListResponseDto
    {
        public List<ContactInquiryAdminDto> Items { get; set; } = new();
        public int Total { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public List<ContactInquiryStatusCountDto> StatusCounts { get; set; } = new();
    }

    // Reports
    public class ReportGroupDto
    {
        public string? Key { get; set; }
        public string Label { get; set; } = string.Empty;
        public string? Color { get; set; }
        public int Count { get; set; }
    }

    public class ReportCountsDto
    {
        public int TotalOrganizations { get; set; }
        public int ApprovedOrganizations { get; set; }
        public int PendingOrganizations { get; set; }
        public int TotalPlayers { get; set; }
        public int ActiveMemberships { get; set; }
        public int ExpiredMemberships { get; set; }
        public int TotalCoaches { get; set; }
        public int TotalTeams { get; set; }
        public int TotalEvents { get; set; }
        public int PublishedEvents { get; set; }
        public int UpcomingEvents { get; set; }
        public int TotalNews { get; set; }
        public int PublishedNews { get; set; }
        public int TotalGalleryImages { get; set; }
        public int PublishedGalleryImages { get; set; }
        public int TotalApplications { get; set; }
        public int PendingApplications { get; set; }
        public int TotalInquiries { get; set; }
        public int TotalEventRegistrations { get; set; }
    }

    public class RecentActivityDto
    {
        public string Type { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string? Subtitle { get; set; }
        public string? Status { get; set; }
        public DateTime Timestamp { get; set; }
    }

    public class ReportSummaryDto
    {
        public DateTime GeneratedAt { get; set; }
        public ReportCountsDto Counts { get; set; } = new();
        public List<ReportGroupDto> OrganizationsByStatus { get; set; } = new();
        public List<ReportGroupDto> ApplicationsByStatus { get; set; } = new();
        public List<ReportGroupDto> InquiriesByStatus { get; set; } = new();
        public List<ReportGroupDto> EventsByStatus { get; set; } = new();
        public List<ReportGroupDto> NewsByStatus { get; set; } = new();
        public List<ReportGroupDto> EventRegistrationsByStatus { get; set; } = new();
        public List<RecentActivityDto> RecentActivity { get; set; } = new();
    }
}
