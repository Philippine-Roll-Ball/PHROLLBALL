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
    [Route("api/events")]
    public class EventsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<EventsController> _logger;

        public EventsController(
            AppDbContext context,
            ContentLookupService lookup,
            ICurrentUserService currentUser,
            ILogger<EventsController> logger)
        {
            _context = context;
            _lookup = lookup;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublishedEvents(
            [FromQuery] int? categoryId = null,
            [FromQuery] string? search = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var now = DateTime.UtcNow;
                var query = _context.Tournaments.AsNoTracking()
                    .Include(t => t.Category)
                    .Where(t => t.Status == ContentStatuses.Published);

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

                var events = await query.ToListAsync(cancellationToken);
                var result = events
                    .Select(e => ContentMapper.ToPublicEventDto(e, now))
                    .OrderByDescending(e => e.IsUpcoming)
                    .ThenBy(e => e.IsUpcoming ? (e.StartDate ?? DateTime.MaxValue) : DateTime.MinValue)
                    .ThenByDescending(e => e.IsUpcoming ? DateTime.MinValue : (e.EndDate ?? e.StartDate ?? DateTime.MinValue))
                    .ThenByDescending(e => e.EventID)
                    .ToList();

                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public events.");
                return StatusCode(500, new { message = "Unable to load events." });
            }
        }

        [HttpGet("{id:int}")]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublishedEvent(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var tournament = await _context.Tournaments.AsNoTracking()
                    .Include(t => t.Category)
                    .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
                if (tournament == null || tournament.Status != ContentStatuses.Published)
                {
                    return NotFound(new { message = "Event not found." });
                }

                return Ok(ContentMapper.ToPublicEventDto(tournament, DateTime.UtcNow));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public event {EventID}.", id);
                return StatusCode(500, new { message = "Unable to load event." });
            }
        }

        [HttpGet("registrations")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> GetRegistrations(
            [FromQuery] int? eventId = null,
            [FromQuery] int? statusOptionId = null,
            [FromQuery] string? search = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.EventRegistrations.AsNoTracking()
                    .Include(r => r.Tournament)
                    .Include(r => r.Organization)
                    .Include(r => r.StatusOption)
                    .Include(r => r.Players)
                    .ThenInclude(p => p.Player)
                    .AsQueryable();

                if (_currentUser.IsOrganizationAdmin)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID == null)
                    {
                        return Ok(Array.Empty<EventRegistrationResponseDto>());
                    }

                    var ownOrganizationId = currentUser.OrganizationID.Value;
                    query = query.Where(r => r.OrganizationID == ownOrganizationId);
                }
                else if (!_currentUser.IsSuperAdmin)
                {
                    return Forbid();
                }

                if (eventId.HasValue)
                {
                    query = query.Where(r => r.TournamentID == eventId.Value);
                }

                if (statusOptionId.HasValue)
                {
                    query = query.Where(r => r.StatusOptionID == statusOptionId.Value);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(r =>
                        (r.Organization != null && r.Organization.Name.ToLower().Contains(term))
                        || (r.Tournament != null && r.Tournament.TournamentName != null
                            && r.Tournament.TournamentName.ToLower().Contains(term))
                        || (r.Notes != null && r.Notes.ToLower().Contains(term)));
                }

                var registrations = await query
                    .OrderByDescending(r => r.RegisteredAt)
                    .ToListAsync(cancellationToken);

                return Ok(registrations.Select(ContentMapper.ToRegistrationDto).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load event registrations.");
                return StatusCode(500, new { message = "Unable to load event registrations." });
            }
        }

        [HttpGet("{id:int}/registrations")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> GetEventRegistrations(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var eventExists = await _context.Tournaments.AnyAsync(t => t.TournamentID == id, cancellationToken);
                if (!eventExists)
                {
                    return NotFound(new { message = "Event not found." });
                }

                var query = _context.EventRegistrations.AsNoTracking()
                    .Include(r => r.Tournament)
                    .Include(r => r.Organization)
                    .Include(r => r.StatusOption)
                    .Include(r => r.Players)
                    .ThenInclude(p => p.Player)
                    .Where(r => r.TournamentID == id);

                if (_currentUser.IsOrganizationAdmin)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID == null)
                    {
                        return Ok(Array.Empty<EventRegistrationResponseDto>());
                    }

                    var ownOrganizationId = currentUser.OrganizationID.Value;
                    query = query.Where(r => r.OrganizationID == ownOrganizationId);
                }
                else if (!_currentUser.IsSuperAdmin)
                {
                    return Forbid();
                }

                var registrations = await query
                    .OrderByDescending(r => r.RegisteredAt)
                    .ToListAsync(cancellationToken);

                return Ok(registrations.Select(ContentMapper.ToRegistrationDto).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load registrations for event {EventID}.", id);
                return StatusCode(500, new { message = "Unable to load event registrations." });
            }
        }

        [HttpPost("{id:int}/registrations")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> RegisterForEvent(
            int id,
            [FromBody] EventRegistrationRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var tournament = await _context.Tournaments
                    .FirstOrDefaultAsync(t => t.TournamentID == id, cancellationToken);
                if (tournament == null)
                {
                    return NotFound(new { message = "Event not found." });
                }

                if (tournament.Status != ContentStatuses.Published)
                {
                    return BadRequest(new { message = "Registration is only available for published events." });
                }

                if (!tournament.RegistrationEnabled)
                {
                    return BadRequest(new { message = "Registration is not enabled for this event." });
                }

                if (tournament.RegistrationDeadline.HasValue
                    && DateTime.UtcNow.Date > tournament.RegistrationDeadline.Value.Date)
                {
                    return BadRequest(new { message = "The registration deadline for this event has passed." });
                }

                int organizationId;
                if (_currentUser.IsOrganizationAdmin)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID == null)
                    {
                        return BadRequest(new { message = "Your account is not linked to an organization." });
                    }

                    if (request.OrganizationID.HasValue
                        && request.OrganizationID.Value != currentUser.OrganizationID.Value)
                    {
                        return Forbid();
                    }

                    organizationId = currentUser.OrganizationID.Value;
                }
                else if (_currentUser.IsSuperAdmin)
                {
                    if (!request.OrganizationID.HasValue)
                    {
                        return BadRequest(new { message = "OrganizationID is required." });
                    }

                    organizationId = request.OrganizationID.Value;
                }
                else
                {
                    return Forbid();
                }

                var organization = await _context.Organizations
                    .FirstOrDefaultAsync(o => o.OrganizationID == organizationId, cancellationToken);
                if (organization == null)
                {
                    return NotFound(new { message = "Organization not found." });
                }

                if (organization.Status != OrganizationStatuses.Approved)
                {
                    return BadRequest(new { message = "Only approved organizations can register for events." });
                }

                var duplicate = await _context.EventRegistrations.AnyAsync(
                    r => r.TournamentID == id && r.OrganizationID == organizationId,
                    cancellationToken);
                if (duplicate)
                {
                    return Conflict(new { message = "This organization is already registered for this event." });
                }

                var playerIds = (request.PlayerUserIDs ?? new List<string>())
                    .Where(idValue => !string.IsNullOrWhiteSpace(idValue))
                    .Select(idValue => idValue.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                var players = new List<Player>();
                if (playerIds.Count > 0)
                {
                    players = await _context.Users
                        .OfType<Player>()
                        .Where(p => playerIds.Contains(p.UserID!))
                        .ToListAsync(cancellationToken);

                    if (players.Count != playerIds.Count)
                    {
                        return BadRequest(new { message = "One or more selected players were not found." });
                    }

                    var invalidPlayer = players.FirstOrDefault(p => p.OrganizationID != organizationId);
                    if (invalidPlayer != null)
                    {
                        return BadRequest(new { message = "Selected players must belong to the registering organization." });
                    }
                }

                var defaultStatus = await _lookup.GetDefaultOptionAsync(
                    ContentOptionScopes.EventRegistrationStatus,
                    "pending",
                    cancellationToken);
                var now = DateTime.UtcNow;
                var registration = new EventRegistration
                {
                    TournamentID = id,
                    Tournament = tournament,
                    OrganizationID = organizationId,
                    Organization = organization,
                    StatusOptionID = defaultStatus?.OptionID,
                    StatusOption = defaultStatus,
                    Notes = ContentHelpers.CleanOptional(request.Notes),
                    RegisteredBy = GetActor(),
                    RegisteredAt = now,
                    UpdatedAt = now,
                    Players = players.Select(p => new EventRegistrationPlayer
                    {
                        PlayerUserID = p.UserID!,
                        Player = p
                    }).ToList()
                };

                await _context.EventRegistrations.AddAsync(registration, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                return CreatedAtAction(
                    nameof(GetEventRegistrations),
                    new { id },
                    ContentMapper.ToRegistrationDto(registration));
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Event registration conflicted for event {EventID}.", id);
                return Conflict(new { message = "This organization is already registered for this event." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to register organization for event {EventID}.", id);
                return StatusCode(500, new { message = "Unable to register for the event." });
            }
        }

        [HttpPatch("registrations/{registrationId:int}/status")]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> UpdateRegistrationStatus(
            int registrationId,
            [FromBody] EventRegistrationStatusUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var registration = await _context.EventRegistrations
                    .Include(r => r.Tournament)
                    .Include(r => r.Organization)
                    .Include(r => r.StatusOption)
                    .Include(r => r.Players)
                    .ThenInclude(p => p.Player)
                    .FirstOrDefaultAsync(r => r.RegistrationID == registrationId, cancellationToken);
                if (registration == null)
                {
                    return NotFound(new { message = "Event registration not found." });
                }

                var now = DateTime.UtcNow;
                if (request.StatusOptionID.HasValue)
                {
                    var statusOption = await _lookup.GetOptionForScopeAsync(
                        request.StatusOptionID,
                        ContentOptionScopes.EventRegistrationStatus,
                        requireActive: false,
                        cancellationToken,
                        asNoTracking: false);
                    if (statusOption == null)
                    {
                        return BadRequest(new { message = "Selected registration status was not found." });
                    }

                    registration.StatusOptionID = statusOption.OptionID;
                    registration.StatusOption = statusOption;
                    registration.ReviewRemarks = ContentHelpers.CleanOptional(request.ReviewRemarks);
                    registration.ReviewedBy = GetActor();
                    registration.ReviewedAt = now;
                    registration.UpdatedAt = now;
                    await _context.SaveChangesAsync(cancellationToken);

                    return Ok(ContentMapper.ToRegistrationDto(registration));
                }
                else
                {
                    registration.StatusOptionID = null;
                    registration.StatusOption = null;
                }

                registration.ReviewRemarks = ContentHelpers.CleanOptional(request.ReviewRemarks);
                registration.ReviewedBy = GetActor();
                registration.ReviewedAt = now;
                registration.UpdatedAt = now;

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToRegistrationDto(registration));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update event registration {RegistrationID}.", registrationId);
                return StatusCode(500, new { message = "Unable to update event registration." });
            }
        }

        [HttpDelete("registrations/{registrationId:int}")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> DeleteRegistration(int registrationId, CancellationToken cancellationToken = default)
        {
            try
            {
                var registration = await _context.EventRegistrations
                    .Include(r => r.Players)
                    .FirstOrDefaultAsync(r => r.RegistrationID == registrationId, cancellationToken);
                if (registration == null)
                {
                    return NotFound(new { message = "Event registration not found." });
                }

                if (_currentUser.IsOrganizationAdmin)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID == null
                        || currentUser.OrganizationID != registration.OrganizationID)
                    {
                        return Forbid();
                    }
                }
                else if (!_currentUser.IsSuperAdmin)
                {
                    return Forbid();
                }

                _context.EventRegistrations.Remove(registration);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "Event registration removed." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete event registration {RegistrationID}.", registrationId);
                return StatusCode(500, new { message = "Unable to delete event registration." });
            }
        }

        private Task<User?> GetCurrentUserAsync(CancellationToken cancellationToken)
        {
            var userId = _currentUser.UserId;
            if (string.IsNullOrWhiteSpace(userId))
            {
                return Task.FromResult<User?>(null);
            }

            return _context.Users.AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserID == userId, cancellationToken);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
