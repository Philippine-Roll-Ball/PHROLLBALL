using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;

namespace server.Services
{
    /// <summary>
    /// Resolves public-safe aggregate statistics from the system of record.
    /// </summary>
    public sealed class PublicStatisticsService
    {
        private readonly AppDbContext _context;

        public PublicStatisticsService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<PublicCountsDto> GetCountsAsync(CancellationToken cancellationToken = default)
        {
            var today = DateTime.UtcNow.Date;
            var organizations = await _context.Organizations.CountAsync(cancellationToken);
            var approvedOrganizations = await _context.Organizations
                .CountAsync(o => o.Status == OrganizationStatuses.Approved, cancellationToken);
            var players = await _context.Users.OfType<Player>().CountAsync(cancellationToken);
            var coaches = await _context.Users.OfType<Coach>().CountAsync(cancellationToken);
            var events = await _context.Tournaments
                .CountAsync(t => t.Status == ContentStatuses.Published, cancellationToken);
            var upcomingEvents = await _context.Tournaments
                .CountAsync(
                    t => t.Status == ContentStatuses.Published
                        && ((t.EndDate != null && t.EndDate >= today)
                            || (t.EndDate == null && t.StartDate != null && t.StartDate >= today)),
                    cancellationToken);
            var news = await _context.News
                .CountAsync(n => n.Status == ContentStatuses.Published, cancellationToken);
            var galleryImages = await _context.GalleryImages
                .CountAsync(g => g.Status == ContentStatuses.Published, cancellationToken);
            var activeMemberships = await _context.Users.OfType<Player>()
                .CountAsync(p => p.MembershipStatus != null
                    && p.MembershipStatus.ToLower() == "active", cancellationToken);

            return new PublicCountsDto
            {
                Organizations = organizations,
                ApprovedOrganizations = approvedOrganizations,
                Players = players,
                Coaches = coaches,
                Events = events,
                UpcomingEvents = upcomingEvents,
                News = news,
                GalleryImages = galleryImages,
                ActiveMemberships = activeMemberships
            };
        }

        public static string ResolveValue(PublicStatistic statistic, PublicCountsDto counts)
        {
            return statistic.Source switch
            {
                StatisticSources.Organizations => counts.ApprovedOrganizations.ToString(),
                StatisticSources.ApprovedOrganizations => counts.ApprovedOrganizations.ToString(),
                StatisticSources.Players => counts.Players.ToString(),
                StatisticSources.Coaches => counts.Coaches.ToString(),
                StatisticSources.Events => counts.Events.ToString(),
                StatisticSources.UpcomingEvents => counts.UpcomingEvents.ToString(),
                StatisticSources.News => counts.News.ToString(),
                StatisticSources.GalleryImages => counts.GalleryImages.ToString(),
                StatisticSources.ActiveMemberships => counts.ActiveMemberships.ToString(),
                StatisticSources.Custom => statistic.CustomValue ?? string.Empty,
                _ => string.Empty
            };
        }

        public List<PublicStatisticDto> ResolvePublicStatistics(
            IEnumerable<PublicStatistic> statistics,
            PublicCountsDto counts)
        {
            return statistics
                .OrderBy(s => s.SortOrder)
                .ThenBy(s => s.StatisticID)
                .Select(s => ContentMapper.ToPublicStatisticDto(s, ResolveValue(s, counts)))
                .ToList();
        }
    }
}
