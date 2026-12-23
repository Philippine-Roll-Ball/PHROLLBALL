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
    [Route("api/players")]
    public class PlayerController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<PlayerController> _logger;

        public PlayerController(
            AppDbContext context,
            ICurrentUserService currentUser,
            ILogger<PlayerController> logger)
        {
            _context = context;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        [Authorize(Roles = RoleNames.PlayerManagementAuthorize)]
        public async Task<IActionResult> GetPlayers(
            [FromQuery] string? search = null,
            [FromQuery] int? organizationId = null,
            [FromQuery] int? teamId = null,
            [FromQuery] string? membershipStatus = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.Users.OfType<Player>().AsNoTracking().AsQueryable();

                if (_currentUser.IsSuperAdmin)
                {
                    // SuperAdmin can see every player.
                }
                else if (_currentUser.IsOrganizationAdmin)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID == null)
                    {
                        return Ok(new PagedResultDto<PlayerRecordDto>
                        {
                            Items = new List<PlayerRecordDto>(),
                            Total = 0,
                            Page = Math.Max(1, page),
                            PageSize = Math.Clamp(pageSize, 1, 100)
                        });
                    }

                    var ownOrganizationId = currentUser.OrganizationID.Value;
                    query = query.Where(p => p.OrganizationID == ownOrganizationId);
                }
                else if (_currentUser.IsCoach)
                {
                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.TeamID == null)
                    {
                        return Ok(new PagedResultDto<PlayerRecordDto>
                        {
                            Items = new List<PlayerRecordDto>(),
                            Total = 0,
                            Page = Math.Max(1, page),
                            PageSize = Math.Clamp(pageSize, 1, 100)
                        });
                    }

                    var assignedTeamId = currentUser.TeamID.Value;
                    query = query.Where(p => p.TeamID == assignedTeamId);
                }
                else if (_currentUser.IsPlayer)
                {
                    var userId = _currentUser.UserId;
                    if (string.IsNullOrWhiteSpace(userId))
                    {
                        return Unauthorized(new { message = "Current user identity is missing." });
                    }

                    query = query.Where(p => p.UserID == userId);
                }
                else
                {
                    return Forbid();
                }

                if (organizationId.HasValue)
                {
                    query = query.Where(p => p.OrganizationID == organizationId.Value);
                }

                if (teamId.HasValue)
                {
                    query = query.Where(p => p.TeamID == teamId.Value);
                }

                if (!string.IsNullOrWhiteSpace(membershipStatus))
                {
                    var statusLower = membershipStatus.Trim().ToLowerInvariant();
                    query = query.Where(p => p.MembershipStatus != null && p.MembershipStatus.ToLower() == statusLower);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(p =>
                        p.FirstName!.ToLower().Contains(term)
                        || p.MiddleName!.ToLower().Contains(term)
                        || p.LastName!.ToLower().Contains(term)
                        || p.Email!.ToLower().Contains(term)
                        || p.ContactNumber!.ToLower().Contains(term)
                        || (p.PlayerNumber != null && p.PlayerNumber.ToLower().Contains(term)));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);

                var total = await query.CountAsync(cancellationToken);
                var players = await query
                    .Include(p => p.Organization)
                    .Include(p => p.TeamAssigned)
                    .OrderBy(p => p.LastName)
                    .ThenBy(p => p.FirstName)
                    .ThenBy(p => p.UserID)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                return Ok(new PagedResultDto<PlayerRecordDto>
                {
                    Items = players.Select(ToPlayerRecord).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load player records.");
                return StatusCode(500, new { message = "Unable to load player records." });
            }
        }

        [HttpGet("{id}")]
        [Authorize(Roles = RoleNames.PlayerManagementAuthorize)]
        public async Task<IActionResult> GetPlayer(string id, CancellationToken cancellationToken = default)
        {
            try
            {
                var player = await _context.Users
                    .OfType<Player>()
                    .AsNoTracking()
                    .Include(p => p.Organization)
                    .Include(p => p.TeamAssigned)
                    .FirstOrDefaultAsync(p => p.UserID == id, cancellationToken);

                if (player == null)
                {
                    return NotFound(new { message = "Player record not found." });
                }

                var scopeError = await CheckPlayerAccessAsync(player, cancellationToken);
                if (scopeError != null)
                {
                    return scopeError;
                }

                return Ok(ToPlayerRecord(player));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load player record {PlayerID}.", id);
                return StatusCode(500, new { message = "Unable to load player record." });
            }
        }

        [HttpPut("{id}")]
        [Authorize(Roles = RoleNames.PlayerUpdateAuthorize)]
        public async Task<IActionResult> UpdatePlayer(
            string id,
            [FromBody] UpdatePlayerDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                if (_currentUser.IsCoach
                    || (!_currentUser.IsSuperAdmin
                        && !_currentUser.IsOrganizationAdmin
                        && !_currentUser.IsPlayer))
                {
                    return Forbid();
                }

                var player = await _context.Users
                    .OfType<Player>()
                    .Include(p => p.Organization)
                    .Include(p => p.TeamAssigned)
                    .FirstOrDefaultAsync(p => p.UserID == id, cancellationToken);

                if (player == null)
                {
                    return NotFound(new { message = "Player record not found." });
                }

                var scopeError = await CheckPlayerAccessAsync(player, cancellationToken);
                if (scopeError != null)
                {
                    return scopeError;
                }

                var validationError = ValidateUpdate(request);
                if (validationError != null)
                {
                    return BadRequest(new { message = validationError });
                }

                if (request.FirstName != null)
                {
                    player.FirstName = request.FirstName.Trim();
                }

                if (request.MiddleName != null)
                {
                    player.MiddleName = request.MiddleName.Trim();
                }

                if (request.LastName != null)
                {
                    player.LastName = request.LastName.Trim();
                }

                if (request.Suffix != null)
                {
                    player.Suffix = string.IsNullOrWhiteSpace(request.Suffix) ? null : request.Suffix.Trim();
                }

                if (request.ContactNumber != null)
                {
                    player.ContactNumber = request.ContactNumber.Trim();
                }

                if (request.BirthDate.HasValue)
                {
                    player.BirthDate = request.BirthDate.Value;
                }

                if (request.Address != null)
                {
                    player.Address = request.Address.Trim();
                }

                if (request.Sex != null)
                {
                    player.Sex = request.Sex.Trim();
                }

                if (request.EducationalAttainment != null)
                {
                    player.EducationalAttainment = request.EducationalAttainment.Trim();
                }

                if (request.ProfileImageUrl != null)
                {
                    player.ProfileImageUrl = string.IsNullOrWhiteSpace(request.ProfileImageUrl)
                        ? null
                        : request.ProfileImageUrl.Trim();
                }

                if (request.Nationality != null)
                {
                    player.Nationality = request.Nationality.Trim();
                }

                if (request.Occupation != null)
                {
                    player.Occupation = request.Occupation.Trim();
                }

                if (request.OtherSports != null)
                {
                    player.OtherSports = request.OtherSports
                        .Where(s => !string.IsNullOrWhiteSpace(s))
                        .Select(s => s!.Trim())
                        .Take(20)
                        .Select(s => (string?)s)
                        .ToList();
                }

                if (_currentUser.IsSuperAdmin && request.OrganizationID.HasValue)
                {
                    var organization = await _context.Organizations
                        .FirstOrDefaultAsync(o => o.OrganizationID == request.OrganizationID.Value, cancellationToken);

                    if (organization == null)
                    {
                        return BadRequest(new { message = "Selected organization was not found." });
                    }

                    if (!string.Equals(organization.Status, OrganizationStatuses.Approved, StringComparison.OrdinalIgnoreCase))
                    {
                        return BadRequest(new { message = "Players can only be assigned to an approved organization." });
                    }

                    player.OrganizationID = organization.OrganizationID;
                    player.Organization = organization;
                }

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ToPlayerRecord(player));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update player record {PlayerID}.", id);
                return StatusCode(500, new { message = "Unable to update player record." });
            }
        }

        private async Task<IActionResult?> CheckPlayerAccessAsync(
            Player player,
            CancellationToken cancellationToken)
        {
            if (_currentUser.IsSuperAdmin)
            {
                return null;
            }

            if (_currentUser.IsOrganizationAdmin)
            {
                var currentUser = await GetCurrentUserAsync(cancellationToken);
                if (currentUser == null)
                {
                    return Unauthorized(new { message = "Current user account was not found." });
                }

                if (currentUser.OrganizationID == null
                    || player.OrganizationID != currentUser.OrganizationID)
                {
                    return Forbid();
                }

                return null;
            }

            if (_currentUser.IsCoach)
            {
                var currentUser = await GetCurrentUserAsync(cancellationToken);
                if (currentUser == null)
                {
                    return Unauthorized(new { message = "Current user account was not found." });
                }

                if (currentUser.TeamID == null || player.TeamID != currentUser.TeamID)
                {
                    return Forbid();
                }

                return null;
            }

            if (_currentUser.IsPlayer)
            {
                var userId = _currentUser.UserId;
                if (string.IsNullOrWhiteSpace(userId)
                    || !string.Equals(player.UserID, userId, StringComparison.OrdinalIgnoreCase))
                {
                    return Forbid();
                }

                return null;
            }

            return Forbid();
        }

        private Task<User?> GetCurrentUserAsync(CancellationToken cancellationToken)
        {
            var userId = _currentUser.UserId;
            if (string.IsNullOrWhiteSpace(userId))
            {
                return Task.FromResult<User?>(null);
            }

            return _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserID == userId, cancellationToken);
        }

        private static string? ValidateUpdate(UpdatePlayerDto request)
        {
            var error = ValidateRequiredIfProvided(request.FirstName, "First name", 50)
                ?? ValidateRequiredIfProvided(request.MiddleName, "Middle name", 50)
                ?? ValidateRequiredIfProvided(request.LastName, "Last name", 50)
                ?? ValidateRequiredIfProvided(request.ContactNumber, "Contact number", 11)
                ?? ValidateRequiredIfProvided(request.Address, "Address", 100)
                ?? ValidateRequiredIfProvided(request.Sex, "Sex", 6)
                ?? ValidateRequiredIfProvided(request.EducationalAttainment, "Educational attainment", 30)
                ?? ValidateRequiredIfProvided(request.Nationality, "Nationality", 15)
                ?? ValidateRequiredIfProvided(request.Occupation, "Occupation", 30);

            if (error != null)
            {
                return error;
            }

            if (request.Suffix != null && request.Suffix.Trim().Length > 5)
            {
                return "Suffix must be 5 characters or fewer.";
            }

            if (request.ProfileImageUrl != null && request.ProfileImageUrl.Trim().Length > 255)
            {
                return "Profile image URL must be 255 characters or fewer.";
            }

            if (request.BirthDate.HasValue
                && (request.BirthDate.Value == default || request.BirthDate.Value.Date > DateTime.UtcNow.Date))
            {
                return "Birth date must be a valid date that is not in the future.";
            }

            if (request.OtherSports != null)
            {
                if (request.OtherSports.Count > 50)
                {
                    return "Too many sports entries were provided.";
                }

                if (request.OtherSports.Any(s => s != null && s.Trim().Length > 50))
                {
                    return "Each sport entry must be 50 characters or fewer.";
                }
            }

            return null;
        }

        private static string? ValidateRequiredIfProvided(string? value, string fieldName, int maxLength)
        {
            if (value == null)
            {
                return null;
            }

            var trimmed = value.Trim();
            if (trimmed.Length == 0)
            {
                return $"{fieldName} cannot be empty.";
            }

            if (trimmed.Length > maxLength)
            {
                return $"{fieldName} must be {maxLength} characters or fewer.";
            }

            return null;
        }

        private static PlayerRecordDto ToPlayerRecord(Player player)
        {
            var fullName = string.Join(
                " ",
                new[] { player.FirstName, player.MiddleName, player.LastName, player.Suffix }
                    .Where(part => !string.IsNullOrWhiteSpace(part)));

            return new PlayerRecordDto
            {
                UserID = player.UserID ?? string.Empty,
                Email = player.Email ?? string.Empty,
                FullName = fullName,
                FirstName = player.FirstName ?? string.Empty,
                MiddleName = player.MiddleName ?? string.Empty,
                LastName = player.LastName ?? string.Empty,
                Suffix = player.Suffix,
                ContactNumber = player.ContactNumber ?? string.Empty,
                BirthDate = player.BirthDate,
                Address = player.Address ?? string.Empty,
                Sex = player.Sex ?? string.Empty,
                EducationalAttainment = player.EducationalAttainment ?? string.Empty,
                ProfileImageUrl = player.ProfileImageUrl,
                Nationality = player.Nationality ?? string.Empty,
                Occupation = player.Occupation ?? string.Empty,
                OtherSports = player.OtherSports?.ToList() ?? new List<string?>(),
                Role = player.Role ?? string.Empty,
                DateRegistered = player.DateRegistered,
                PlayerNumber = player.PlayerNumber,
                MembershipStatus = player.MembershipStatus,
                MembershipExpiresAt = player.MembershipExpiresAt,
                OrganizationID = player.OrganizationID,
                OrganizationName = player.Organization?.Name,
                TeamID = player.TeamID,
                TeamName = player.TeamAssigned?.TeamName
            };
        }
    }
}
