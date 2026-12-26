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
    [Route("api/content/events")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentEventsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<ContentEventsController> _logger;

        public ContentEventsController(
            AppDbContext context,
            ContentLookupService lookup,
            ICurrentUserService currentUser,
            ILogger<ContentEventsController> logger)
        {
            _context = context;
            _lookup = lookup;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetEvents(
            [FromQuery] string? status = null,
            [FromQuery] int? categoryId = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.Tournaments.AsNoTracking()
                    .Include(t => t.Category)
                    .AsQueryable();

                if (!string.IsNullOrWhiteSpace(status))
                {
                    var normalizedStatus = ContentStatuses.Normalize(status);
                    if (normalizedStatus == null)
                    {
                        return BadRequest(new { message = "Invalid event status filter." });
                    }

                    query = query.Where(t => t.Status == normalizedStatus);
                }

                if (categoryId.HasValue)
                {
                    query = query.Where(t => t.CategoryID == categoryId.Value);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(t =>
                        (t.TournamentName != null && t.TournamentName.ToLower().Contains(term))
                        || (t.Description != null && t.Description.ToLower().Contains(term))
                        || (t.Location != null && t.Location.ToLower().Contains(term)));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);
                var total = await query.CountAsync(cancellationToken);

                var events = await query
                    .OrderByDescending(t => t.StartDate ?? t.DateCreated)
                    .ThenByDescending(t => t.TournamentID)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                var ids = events.Where(e => e.TournamentID.HasValue)
                    .Select(e => e.TournamentID!.Value).ToList();
                var registrationCounts = await _context.EventRegistrations
                    .Where(r => ids.Contains(r.TournamentID))
                    .GroupBy(r => r.TournamentID)
                    .Select(g => new { EventID = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(g => g.EventID, g => g.Count, cancellationToken);

                return Ok(new PagedResultDto<EventAdminResponseDto>
                {
                    Items = events.Select(e => ContentMapper.ToEventAdminDto(
                        e,
                        e.TournamentID.HasValue && registrationCounts.TryGetValue(e.TournamentID.Value, out var count)
                            ? count
                            : 0)).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load events for content management.");
                return StatusCode(500, new { message = "Unable to load events." });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetEvent(int id, CancellationToken cancellationToken = default)
        {
            var tournament = await _context.Tournaments.AsNoTracking()
                .Include(t => t.Category)
                .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
            if (tournament == null)
            {
                return NotFound(new { message = "Event not found." });
            }

            var registrationCount = await _context.EventRegistrations
                .CountAsync(r => r.TournamentID == id, cancellationToken);
            return Ok(ContentMapper.ToEventAdminDto(tournament, registrationCount));
        }

        [HttpPost]
        public async Task<IActionResult> CreateEvent(
            [FromBody] EventRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var validation = await ValidateRequestAsync(request, cancellationToken);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? ContentStatuses.Draft
                    : validation.Status!;

                var tournament = new Tournament
                {
                    TournamentName = validation.Title!,
                    Description = ContentHelpers.CleanOptional(request.Description),
                    CategoryID = request.CategoryID,
                    Location = ContentHelpers.CleanOptional(request.Location),
                    StartDate = request.StartDate,
                    EndDate = request.EndDate,
                    DateCreated = now,
                    Duration = request.Duration,
                    TournamentType = validation.TournamentType!,
                    ImageUrl = ContentHelpers.CleanOptional(request.ImageUrl),
                    Status = status,
                    PublishedAt = status == ContentStatuses.Published ? now : null,
                    RegistrationEnabled = request.RegistrationEnabled,
                    RegistrationDeadline = request.RegistrationDeadline,
                    CreatedBy = GetActor(),
                    UpdatedAt = now
                };

                await _context.Tournaments.AddAsync(tournament, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                var category = tournament.CategoryID.HasValue
                    ? await _lookup.GetOptionForScopeAsync(
                        tournament.CategoryID,
                        ContentOptionScopes.EventCategory,
                        requireActive: false,
                        cancellationToken)
                    : null;
                var dto = ContentMapper.ToEventAdminDto(tournament);
                dto.CategoryName = category?.Name;
                dto.CategoryColor = category?.Color;

                return CreatedAtAction(
                    nameof(GetEvent),
                    new { id = tournament.TournamentID },
                    dto);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create event.");
                return StatusCode(500, new { message = "Unable to create event." });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateEvent(
            int id,
            [FromBody] EventRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var tournament = await _context.Tournaments
                    .Include(t => t.Category)
                    .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
                if (tournament == null)
                {
                    return NotFound(new { message = "Event not found." });
                }

                var validation = await ValidateRequestAsync(request, cancellationToken);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? tournament.Status
                    : validation.Status!;
                var category = request.CategoryID.HasValue
                    ? await _lookup.GetOptionForScopeAsync(
                        request.CategoryID,
                        ContentOptionScopes.EventCategory,
                        requireActive: false,
                        cancellationToken,
                        asNoTracking: false)
                    : null;

                tournament.TournamentName = validation.Title!;
                tournament.Description = ContentHelpers.CleanOptional(request.Description);
                tournament.CategoryID = request.CategoryID;
                tournament.Category = category;
                tournament.Location = ContentHelpers.CleanOptional(request.Location);
                tournament.StartDate = request.StartDate;
                tournament.EndDate = request.EndDate;
                tournament.Duration = request.Duration;
                tournament.TournamentType = validation.TournamentType!;
                tournament.ImageUrl = ContentHelpers.CleanOptional(request.ImageUrl);
                tournament.Status = status;
                if (status == ContentStatuses.Published && tournament.PublishedAt == null)
                {
                    tournament.PublishedAt = now;
                }

                tournament.RegistrationEnabled = request.RegistrationEnabled;
                tournament.RegistrationDeadline = request.RegistrationDeadline;
                tournament.UpdatedAt = now;

                await _context.SaveChangesAsync(cancellationToken);

                var registrationCount = await _context.EventRegistrations
                    .CountAsync(r => r.TournamentID == id, cancellationToken);
                return Ok(ContentMapper.ToEventAdminDto(tournament, registrationCount));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update event {EventID}.", id);
                return StatusCode(500, new { message = "Unable to update event." });
            }
        }

        [HttpPatch("{id:int}/status")]
        public async Task<IActionResult> UpdateEventStatus(
            int id,
            [FromBody] EventStatusUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid event status. Allowed values are Draft, Published, and Archived." });
                }

                var tournament = await _context.Tournaments
                    .Include(t => t.Category)
                    .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
                if (tournament == null)
                {
                    return NotFound(new { message = "Event not found." });
                }

                var now = DateTime.UtcNow;
                tournament.Status = status;
                if (status == ContentStatuses.Published && tournament.PublishedAt == null)
                {
                    tournament.PublishedAt = now;
                }

                tournament.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);

                var registrationCount = await _context.EventRegistrations
                    .CountAsync(r => r.TournamentID == id, cancellationToken);
                return Ok(ContentMapper.ToEventAdminDto(tournament, registrationCount));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update event status {EventID}.", id);
                return StatusCode(500, new { message = "Unable to update event status." });
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteEvent(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var tournament = await _context.Tournaments
                    .Include(t => t.Registrations)
                    .ThenInclude(r => r.Players)
                    .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
                if (tournament == null)
                {
                    return NotFound(new { message = "Event not found." });
                }

                _context.Tournaments.Remove(tournament);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "Event deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete event {EventID}.", id);
                return StatusCode(500, new { message = "Unable to delete event." });
            }
        }

        private async Task<(string? Error, string? Title, string? Status, string? TournamentType)> ValidateRequestAsync(
            EventRequestDto request,
            CancellationToken cancellationToken)
        {
            var title = request.Title?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(title))
            {
                return ("Event title is required.", null, null, null);
            }

            if (title.Length > 200)
            {
                return ("Event title must be 200 characters or fewer.", null, null, null);
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return ("Invalid event status. Allowed values are Draft, Published, and Archived.", null, null, null);
                }
            }

            if (request.StartDate.HasValue && request.EndDate.HasValue
                && request.EndDate.Value.Date < request.StartDate.Value.Date)
            {
                return ("Event end date cannot be before the start date.", null, null, null);
            }

            ContentOption? category = null;
            if (request.CategoryID.HasValue)
            {
                category = await _lookup.GetOptionForScopeAsync(
                    request.CategoryID,
                    ContentOptionScopes.EventCategory,
                    requireActive: false,
                    cancellationToken);
                if (category == null)
                {
                    return ("Selected event category was not found.", null, null, null);
                }
            }

            var tournamentType = category?.Name;
            if (string.IsNullOrWhiteSpace(tournamentType))
            {
                tournamentType = ContentHelpers.CleanOptional(request.TournamentType);
            }

            if (string.IsNullOrWhiteSpace(tournamentType))
            {
                tournamentType = "Event";
            }

            if (tournamentType.Length > 100)
            {
                return ("Event type must be 100 characters or fewer.", null, null, null);
            }

            return (null, title, status, tournamentType);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
