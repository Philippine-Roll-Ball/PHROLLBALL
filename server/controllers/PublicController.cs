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
    [Route("api/public")]
    public class PublicController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly PublicStatisticsService _statisticsService;
        private readonly ILogger<PublicController> _logger;

        public PublicController(
            AppDbContext context,
            PublicStatisticsService statisticsService,
            ILogger<PublicController> logger)
        {
            _context = context;
            _statisticsService = statisticsService;
            _logger = logger;
        }

        [HttpGet("organizations")]
        [AllowAnonymous]
        public async Task<IActionResult> GetApprovedOrganizations(CancellationToken cancellationToken = default)
        {
            var organizations = await _context.Organizations
                .AsNoTracking()
                .Where(o => o.Status == OrganizationStatuses.Approved)
                .OrderBy(o => o.Name)
                .Select(o => new PublicOrganizationDto
                {
                    OrganizationID = o.OrganizationID,
                    Name = o.Name,
                    Acronym = o.Acronym,
                    Address = o.Address,
                    ContactEmail = o.ContactEmail,
                    ContactPhone = o.ContactPhone,
                    Description = o.Description,
                    LogoUrl = o.LogoUrl
                })
                .ToListAsync(cancellationToken);

            return Ok(organizations);
        }

        [HttpGet("stats")]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublicStats(CancellationToken cancellationToken = default)
        {
            try
            {
                var counts = await _statisticsService.GetCountsAsync(cancellationToken);
                var publishedStatistics = await _context.PublicStatistics.AsNoTracking()
                    .Where(s => s.Status == ContentStatuses.Published)
                    .OrderBy(s => s.SortOrder)
                    .ThenBy(s => s.StatisticID)
                    .ToListAsync(cancellationToken);

                return Ok(new PublicStatsResponseDto
                {
                    GeneratedAt = DateTime.UtcNow,
                    Counts = counts,
                    Statistics = _statisticsService.ResolvePublicStatistics(publishedStatistics, counts)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public statistics.");
                return StatusCode(500, new { message = "Unable to load public statistics." });
            }
        }

        [HttpGet("contact-channels")]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublicContactChannels(CancellationToken cancellationToken = default)
        {
            try
            {
                var channels = await _context.ContactChannels.AsNoTracking()
                    .Where(c => c.Status == ContentStatuses.Published)
                    .OrderBy(c => c.SortOrder)
                    .ThenBy(c => c.ChannelID)
                    .ToListAsync(cancellationToken);

                return Ok(channels.Select(ContentMapper.ToPublicChannelDto).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public contact channels.");
                return StatusCode(500, new { message = "Unable to load contact channels." });
            }
        }
    }
}
