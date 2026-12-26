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
    [Route("api/content/stats")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentStatsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly PublicStatisticsService _statisticsService;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<ContentStatsController> _logger;

        public ContentStatsController(
            AppDbContext context,
            PublicStatisticsService statisticsService,
            ICurrentUserService currentUser,
            ILogger<ContentStatsController> logger)
        {
            _context = context;
            _statisticsService = statisticsService;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetStatistics(CancellationToken cancellationToken = default)
        {
            try
            {
                var counts = await _statisticsService.GetCountsAsync(cancellationToken);
                var items = await _context.PublicStatistics.AsNoTracking()
                    .OrderBy(s => s.SortOrder)
                    .ThenBy(s => s.StatisticID)
                    .ToListAsync(cancellationToken);

                return Ok(items.Select(s => ContentMapper.ToStatisticAdminDto(
                    s,
                    PublicStatisticsService.ResolveValue(s, counts))).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public statistics for management.");
                return StatusCode(500, new { message = "Unable to load public statistics." });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetStatistic(int id, CancellationToken cancellationToken = default)
        {
            var statistic = await _context.PublicStatistics.AsNoTracking()
                .FirstOrDefaultAsync(s => s.StatisticID == id, cancellationToken);
            if (statistic == null)
            {
                return NotFound(new { message = "Public statistic not found." });
            }

            var counts = await _statisticsService.GetCountsAsync(cancellationToken);
            return Ok(ContentMapper.ToStatisticAdminDto(statistic, PublicStatisticsService.ResolveValue(statistic, counts)));
        }

        [HttpPost]
        public async Task<IActionResult> CreateStatistic(
            [FromBody] PublicStatisticRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var validation = ValidateRequest(request);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? ContentStatuses.Draft
                    : validation.Status!;
                var statistic = new PublicStatistic
                {
                    Label = validation.Label!,
                    Description = ContentHelpers.CleanOptional(request.Description),
                    Source = validation.Source!,
                    CustomValue = validation.Source == StatisticSources.Custom
                        ? validation.CustomValue
                        : null,
                    Suffix = ContentHelpers.CleanOptional(request.Suffix),
                    Icon = validation.Icon,
                    SortOrder = request.SortOrder,
                    Status = status,
                    PublishedAt = status == ContentStatuses.Published ? now : null,
                    CreatedBy = GetActor(),
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.PublicStatistics.AddAsync(statistic, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                var counts = await _statisticsService.GetCountsAsync(cancellationToken);
                return CreatedAtAction(
                    nameof(GetStatistic),
                    new { id = statistic.StatisticID },
                    ContentMapper.ToStatisticAdminDto(statistic, PublicStatisticsService.ResolveValue(statistic, counts)));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create public statistic.");
                return StatusCode(500, new { message = "Unable to create public statistic." });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateStatistic(
            int id,
            [FromBody] PublicStatisticRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var statistic = await _context.PublicStatistics
                    .FirstOrDefaultAsync(s => s.StatisticID == id, cancellationToken);
                if (statistic == null)
                {
                    return NotFound(new { message = "Public statistic not found." });
                }

                var validation = ValidateRequest(request);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? statistic.Status
                    : validation.Status!;

                statistic.Label = validation.Label!;
                statistic.Description = ContentHelpers.CleanOptional(request.Description);
                statistic.Source = validation.Source!;
                statistic.CustomValue = validation.Source == StatisticSources.Custom
                    ? validation.CustomValue
                    : null;
                statistic.Suffix = ContentHelpers.CleanOptional(request.Suffix);
                statistic.Icon = validation.Icon;
                statistic.SortOrder = request.SortOrder;
                statistic.Status = status;
                if (status == ContentStatuses.Published && statistic.PublishedAt == null)
                {
                    statistic.PublishedAt = now;
                }

                statistic.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);

                var counts = await _statisticsService.GetCountsAsync(cancellationToken);
                return Ok(ContentMapper.ToStatisticAdminDto(
                    statistic,
                    PublicStatisticsService.ResolveValue(statistic, counts)));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update public statistic {StatisticID}.", id);
                return StatusCode(500, new { message = "Unable to update public statistic." });
            }
        }

        [HttpPatch("{id:int}/status")]
        public async Task<IActionResult> UpdateStatisticStatus(
            int id,
            [FromBody] EventStatusUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid status. Allowed values are Draft, Published, and Archived." });
                }

                var statistic = await _context.PublicStatistics
                    .FirstOrDefaultAsync(s => s.StatisticID == id, cancellationToken);
                if (statistic == null)
                {
                    return NotFound(new { message = "Public statistic not found." });
                }

                var now = DateTime.UtcNow;
                statistic.Status = status;
                if (status == ContentStatuses.Published && statistic.PublishedAt == null)
                {
                    statistic.PublishedAt = now;
                }

                statistic.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);

                var counts = await _statisticsService.GetCountsAsync(cancellationToken);
                return Ok(ContentMapper.ToStatisticAdminDto(
                    statistic,
                    PublicStatisticsService.ResolveValue(statistic, counts)));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update public statistic status {StatisticID}.", id);
                return StatusCode(500, new { message = "Unable to update public statistic status." });
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteStatistic(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var statistic = await _context.PublicStatistics
                    .FirstOrDefaultAsync(s => s.StatisticID == id, cancellationToken);
                if (statistic == null)
                {
                    return NotFound(new { message = "Public statistic not found." });
                }

                _context.PublicStatistics.Remove(statistic);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "Public statistic deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete public statistic {StatisticID}.", id);
                return StatusCode(500, new { message = "Unable to delete public statistic." });
            }
        }

        private static (string? Error, string? Label, string? Source, string? CustomValue, string? Icon, string? Status) ValidateRequest(
            PublicStatisticRequestDto request)
        {
            var label = request.Label?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(label))
            {
                return ("Label is required.", null, null, null, null, null);
            }

            if (label.Length > 100)
            {
                return ("Label must be 100 characters or fewer.", null, null, null, null, null);
            }

            var source = StatisticSources.Normalize(request.Source);
            if (source == null)
            {
                return ("Unknown statistic source.", null, null, null, null, null);
            }

            var customValue = ContentHelpers.CleanOptional(request.CustomValue);
            if (source == StatisticSources.Custom && string.IsNullOrWhiteSpace(customValue))
            {
                return ("A custom value is required when the source is Custom.", null, null, null, null, null);
            }

            if (customValue != null && customValue.Length > 50)
            {
                return ("Custom value must be 50 characters or fewer.", null, null, null, null, null);
            }

            string? icon = null;
            if (!string.IsNullOrWhiteSpace(request.Icon))
            {
                icon = ContactChannelIcons.Normalize(request.Icon);
                if (icon == null)
                {
                    return ("Unknown icon selection.", null, null, null, null, null);
                }
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return ("Invalid status. Allowed values are Draft, Published, and Archived.", null, null, null, null, null);
                }
            }

            return (null, label, source, customValue, icon, status);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
