using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

namespace server.Controllers
{
    [ApiController]
    [Route("api/reports")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ReportsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<ReportsController> _logger;

        public ReportsController(AppDbContext context, ILogger<ReportsController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary(CancellationToken cancellationToken = default)
        {
            try
            {
                var today = DateTime.UtcNow.Date;

                var organizations = await _context.Organizations.AsNoTracking()
                    .Select(o => o.Status)
                    .ToListAsync(cancellationToken);
                var players = await _context.Users.OfType<Player>().AsNoTracking()
                    .Select(p => new { p.MembershipStatus, p.MembershipExpiresAt })
                    .ToListAsync(cancellationToken);
                var coachesCount = await _context.Users.OfType<Coach>().CountAsync(cancellationToken);
                var teamsCount = await _context.Teams.CountAsync(cancellationToken);

                var events = await _context.Tournaments.AsNoTracking()
                    .Select(t => new { t.Status, t.StartDate, t.EndDate })
                    .ToListAsync(cancellationToken);
                var news = await _context.News.AsNoTracking()
                    .Select(n => new { n.Status })
                    .ToListAsync(cancellationToken);
                var gallery = await _context.GalleryImages.AsNoTracking()
                    .Select(g => new { g.Status })
                    .ToListAsync(cancellationToken);

                var applications = await _context.Applications.AsNoTracking()
                    .Select(a => new { a.Status, a.Type, a.ApplicantEmail, a.CreatedAt })
                    .ToListAsync(cancellationToken);
                var inquiries = await _context.ContactInquiries.AsNoTracking()
                    .Include(i => i.StatusOption)
                    .ToListAsync(cancellationToken);
                var registrations = await _context.EventRegistrations.AsNoTracking()
                    .Select(r => new { r.StatusOptionID })
                    .ToListAsync(cancellationToken);

                var activeMemberships = players.Count(p =>
                    string.Equals(p.MembershipStatus, "Active", StringComparison.OrdinalIgnoreCase));
                var expiredMemberships = players.Count(p =>
                    string.Equals(p.MembershipStatus, "Expired", StringComparison.OrdinalIgnoreCase)
                    || (p.MembershipExpiresAt.HasValue && p.MembershipExpiresAt.Value.Date < today));

                var counts = new ReportCountsDto
                {
                    TotalOrganizations = organizations.Count,
                    ApprovedOrganizations = organizations.Count(s => s == OrganizationStatuses.Approved),
                    PendingOrganizations = organizations.Count(s => s == OrganizationStatuses.Pending),
                    TotalPlayers = players.Count,
                    ActiveMemberships = activeMemberships,
                    ExpiredMemberships = expiredMemberships,
                    TotalCoaches = coachesCount,
                    TotalTeams = teamsCount,
                    TotalEvents = events.Count,
                    PublishedEvents = events.Count(e => e.Status == ContentStatuses.Published),
                    UpcomingEvents = events.Count(e =>
                        e.Status == ContentStatuses.Published
                        && ((e.EndDate.HasValue && e.EndDate.Value.Date >= today)
                            || (!e.EndDate.HasValue && e.StartDate.HasValue && e.StartDate.Value.Date >= today))),
                    TotalNews = news.Count,
                    PublishedNews = news.Count(n => n.Status == ContentStatuses.Published),
                    TotalGalleryImages = gallery.Count,
                    PublishedGalleryImages = gallery.Count(g => g.Status == ContentStatuses.Published),
                    TotalApplications = applications.Count,
                    PendingApplications = applications.Count(a =>
                        a.Status == ApplicationStatuses.Submitted || a.Status == ApplicationStatuses.UnderReview),
                    TotalInquiries = inquiries.Count,
                    TotalEventRegistrations = registrations.Count
                };

                var inquiryOptions = await _context.ContentOptions.AsNoTracking()
                    .Where(o => o.Scope == ContentOptionScopes.InquiryStatus)
                    .OrderBy(o => o.SortOrder)
                    .ThenBy(o => o.OptionID)
                    .ToListAsync(cancellationToken);
                var registrationOptions = await _context.ContentOptions.AsNoTracking()
                    .Where(o => o.Scope == ContentOptionScopes.EventRegistrationStatus)
                    .OrderBy(o => o.SortOrder)
                    .ThenBy(o => o.OptionID)
                    .ToListAsync(cancellationToken);

                var summary = new ReportSummaryDto
                {
                    GeneratedAt = DateTime.UtcNow,
                    Counts = counts,
                    OrganizationsByStatus = OrganizationStatuses.All
                        .Select(status => new ReportGroupDto
                        {
                            Key = status,
                            Label = status,
                            Count = organizations.Count(s => s == status)
                        }).ToList(),
                    ApplicationsByStatus = ApplicationStatuses.All
                        .Select(status => new ReportGroupDto
                        {
                            Key = status,
                            Label = status,
                            Count = applications.Count(a => a.Status == status)
                        }).ToList(),
                    EventsByStatus = ContentStatuses.All
                        .Select(status => new ReportGroupDto
                        {
                            Key = status,
                            Label = status,
                            Count = events.Count(e => e.Status == status)
                        }).ToList(),
                    NewsByStatus = ContentStatuses.All
                        .Select(status => new ReportGroupDto
                        {
                            Key = status,
                            Label = status,
                            Count = news.Count(n => n.Status == status)
                        }).ToList(),
                    InquiriesByStatus = inquiryOptions
                        .Select(option => new ReportGroupDto
                        {
                            Key = option.OptionID.ToString(),
                            Label = option.Name,
                            Color = option.Color,
                            Count = inquiries.Count(i => i.StatusOptionID == option.OptionID)
                        }).ToList(),
                    EventRegistrationsByStatus = registrationOptions
                        .Select(option => new ReportGroupDto
                        {
                            Key = option.OptionID.ToString(),
                            Label = option.Name,
                            Color = option.Color,
                            Count = registrations.Count(r => r.StatusOptionID == option.OptionID)
                        }).ToList()
                };

                var uncategorizedInquiries = inquiries.Count(i => i.StatusOptionID == null);
                if (uncategorizedInquiries > 0)
                {
                    summary.InquiriesByStatus.Add(new ReportGroupDto
                    {
                        Key = null,
                        Label = "Uncategorized",
                        Count = uncategorizedInquiries
                    });
                }

                var uncategorizedRegistrations = registrations.Count(r => r.StatusOptionID == null);
                if (uncategorizedRegistrations > 0)
                {
                    summary.EventRegistrationsByStatus.Add(new ReportGroupDto
                    {
                        Key = null,
                        Label = "Uncategorized",
                        Count = uncategorizedRegistrations
                    });
                }

                var recentApplications = await _context.Applications.AsNoTracking()
                    .OrderByDescending(a => a.CreatedAt)
                    .Take(5)
                    .Select(a => new RecentActivityDto
                    {
                        Type = "Application",
                        Title = a.Type + " application",
                        Subtitle = a.ApplicantEmail,
                        Status = a.Status,
                        Timestamp = a.CreatedAt
                    })
                    .ToListAsync(cancellationToken);

                var recentInquiries = inquiries
                    .OrderByDescending(i => i.CreatedAt)
                    .Take(5)
                    .Select(i => new RecentActivityDto
                    {
                        Type = "Inquiry",
                        Title = i.Subject,
                        Subtitle = i.Name + " · " + i.Email,
                        Status = i.StatusOption?.Name,
                        Timestamp = i.CreatedAt
                    })
                    .ToList();

                var recentEvents = await _context.Tournaments.AsNoTracking()
                    .OrderByDescending(t => t.UpdatedAt)
                    .Take(5)
                    .Select(t => new RecentActivityDto
                    {
                        Type = "Event",
                        Title = t.TournamentName ?? "Event",
                        Subtitle = t.Location,
                        Status = t.Status,
                        Timestamp = t.UpdatedAt
                    })
                    .ToListAsync(cancellationToken);

                var recentNews = await _context.News.AsNoTracking()
                    .OrderByDescending(n => n.UpdatedAt)
                    .Take(5)
                    .Select(n => new RecentActivityDto
                    {
                        Type = "News",
                        Title = n.Headline,
                        Subtitle = n.Author,
                        Status = n.Status,
                        Timestamp = n.UpdatedAt
                    })
                    .ToListAsync(cancellationToken);

                var recentGallery = await _context.GalleryImages.AsNoTracking()
                    .OrderByDescending(g => g.UpdatedAt)
                    .Take(5)
                    .Select(g => new RecentActivityDto
                    {
                        Type = "Gallery",
                        Title = g.Title,
                        Subtitle = g.UploadedBy,
                        Status = g.Status,
                        Timestamp = g.UpdatedAt
                    })
                    .ToListAsync(cancellationToken);

                summary.RecentActivity = recentApplications
                    .Concat(recentInquiries)
                    .Concat(recentEvents)
                    .Concat(recentNews)
                    .Concat(recentGallery)
                    .OrderByDescending(a => a.Timestamp)
                    .Take(15)
                    .ToList();

                return Ok(summary);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to build report summary.");
                return StatusCode(500, new { message = "Unable to build report summary." });
            }
        }
    }
}
