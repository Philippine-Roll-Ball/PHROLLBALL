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
    [Route("api/organizations")]
    public class OrganizationController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<OrganizationController> _logger;

        public OrganizationController(
            AppDbContext context,
            ICurrentUserService currentUser,
            ILogger<OrganizationController> logger)
        {
            _context = context;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> GetOrganizations(
            [FromQuery] string? status = null,
            [FromQuery] string? search = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.Organizations.AsNoTracking().AsQueryable();

                if (_currentUser.IsSuperAdmin)
                {
                    if (!string.IsNullOrWhiteSpace(status))
                    {
                        var normalizedStatus = OrganizationStatuses.Normalize(status);
                        if (normalizedStatus == null)
                        {
                            return BadRequest(new { message = "Invalid organization status filter." });
                        }

                        query = query.Where(o => o.Status == normalizedStatus);
                    }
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
                        return Ok(Array.Empty<OrganizationResponseDto>());
                    }

                    var organizationId = currentUser.OrganizationID.Value;
                    query = query.Where(o => o.OrganizationID == organizationId);

                    if (!string.IsNullOrWhiteSpace(status))
                    {
                        var normalizedStatus = OrganizationStatuses.Normalize(status);
                        if (normalizedStatus == null)
                        {
                            return BadRequest(new { message = "Invalid organization status filter." });
                        }

                        query = query.Where(o => o.Status == normalizedStatus);
                    }
                }
                else
                {
                    return Forbid();
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(o =>
                        o.Name.ToLower().Contains(term)
                        || (o.Acronym != null && o.Acronym.ToLower().Contains(term))
                        || o.Address.ToLower().Contains(term)
                        || o.ContactEmail.ToLower().Contains(term)
                        || o.ContactPhone.ToLower().Contains(term));
                }

                var organizations = await query
                    .OrderBy(o => o.Name)
                    .ToListAsync(cancellationToken);

                return Ok(organizations.Select(ToResponse).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load organizations.");
                return StatusCode(500, new { message = "Unable to load organizations." });
            }
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> GetOrganization(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var organization = await _context.Organizations
                    .AsNoTracking()
                    .FirstOrDefaultAsync(o => o.OrganizationID == id, cancellationToken);

                if (organization == null)
                {
                    return NotFound(new { message = "Organization not found." });
                }

                if (!_currentUser.IsSuperAdmin)
                {
                    if (!_currentUser.IsOrganizationAdmin)
                    {
                        return Forbid();
                    }

                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID != organization.OrganizationID)
                    {
                        return Forbid();
                    }
                }

                return Ok(ToResponse(organization));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load organization {OrganizationID}.", id);
                return StatusCode(500, new { message = "Unable to load organization." });
            }
        }

        [HttpPost]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> CreateOrganization(
            [FromBody] CreateOrganizationDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var name = request.Name?.Trim() ?? string.Empty;
                var acronym = CleanOptional(request.Acronym);
                var address = request.Address?.Trim() ?? string.Empty;
                var contactEmail = request.ContactEmail?.Trim() ?? string.Empty;
                var contactPhone = request.ContactPhone?.Trim() ?? string.Empty;

                if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(address) ||
                    string.IsNullOrWhiteSpace(contactEmail) || string.IsNullOrWhiteSpace(contactPhone))
                {
                    return BadRequest(new { message = "Name, address, contact email, and contact phone are required." });
                }

                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? OrganizationStatuses.Pending
                    : OrganizationStatuses.Normalize(request.Status);

                if (status == null)
                {
                    return BadRequest(new
                    {
                        message = "Invalid organization status. Allowed values are Pending, Approved, Rejected, and Inactive."
                    });
                }

                var nameLower = name.ToLowerInvariant();
                if (await _context.Organizations.AnyAsync(o => o.Name.ToLower() == nameLower, cancellationToken))
                {
                    return Conflict(new { message = "An organization with this name already exists." });
                }

                if (acronym != null)
                {
                    var acronymLower = acronym.ToLowerInvariant();
                    if (await _context.Organizations.AnyAsync(
                            o => o.Acronym != null && o.Acronym.ToLower() == acronymLower,
                            cancellationToken))
                    {
                        return Conflict(new { message = "An organization with this acronym already exists." });
                    }
                }

                var now = DateTime.UtcNow;
                var organization = new Organization
                {
                    Name = name,
                    Acronym = acronym,
                    Address = address,
                    ContactEmail = contactEmail,
                    ContactPhone = contactPhone,
                    Description = CleanOptional(request.Description),
                    LogoUrl = CleanOptional(request.LogoUrl),
                    Status = status,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                if (status == OrganizationStatuses.Approved)
                {
                    organization.ApprovedBy = GetActor();
                    organization.ApprovedAt = now;
                }

                await _context.Organizations.AddAsync(organization, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                return CreatedAtAction(
                    nameof(GetOrganization),
                    new { id = organization.OrganizationID },
                    ToResponse(organization));
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Organization creation conflicted with an existing record.");
                return Conflict(new { message = "An organization with this name or acronym already exists." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create organization.");
                return StatusCode(500, new { message = "Unable to create organization." });
            }
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = RoleNames.SuperAdminOrOrgAdminAuthorize)]
        public async Task<IActionResult> UpdateOrganization(
            int id,
            [FromBody] UpdateOrganizationDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var organization = await _context.Organizations
                    .FirstOrDefaultAsync(o => o.OrganizationID == id, cancellationToken);

                if (organization == null)
                {
                    return NotFound(new { message = "Organization not found." });
                }

                var isSuperAdmin = _currentUser.IsSuperAdmin;
                if (!isSuperAdmin)
                {
                    if (!_currentUser.IsOrganizationAdmin)
                    {
                        return Forbid();
                    }

                    var currentUser = await GetCurrentUserAsync(cancellationToken);
                    if (currentUser == null)
                    {
                        return Unauthorized(new { message = "Current user account was not found." });
                    }

                    if (currentUser.OrganizationID != organization.OrganizationID)
                    {
                        return Forbid();
                    }
                }

                string? requestedStatus = null;
                if (!string.IsNullOrWhiteSpace(request.Status))
                {
                    requestedStatus = OrganizationStatuses.Normalize(request.Status);
                    if (requestedStatus == null)
                    {
                        return BadRequest(new
                        {
                            message = "Invalid organization status. Allowed values are Pending, Approved, Rejected, and Inactive."
                        });
                    }

                    if (!isSuperAdmin && requestedStatus != organization.Status)
                    {
                        return Forbid();
                    }
                }

                var name = request.Name?.Trim() ?? string.Empty;
                var acronym = CleanOptional(request.Acronym);
                var address = request.Address?.Trim() ?? string.Empty;
                var contactEmail = request.ContactEmail?.Trim() ?? string.Empty;
                var contactPhone = request.ContactPhone?.Trim() ?? string.Empty;

                if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(address) ||
                    string.IsNullOrWhiteSpace(contactEmail) || string.IsNullOrWhiteSpace(contactPhone))
                {
                    return BadRequest(new { message = "Name, address, contact email, and contact phone are required." });
                }

                var nameLower = name.ToLowerInvariant();
                if (await _context.Organizations.AnyAsync(
                        o => o.OrganizationID != id && o.Name.ToLower() == nameLower,
                        cancellationToken))
                {
                    return Conflict(new { message = "An organization with this name already exists." });
                }

                if (acronym != null)
                {
                    var acronymLower = acronym.ToLowerInvariant();
                    if (await _context.Organizations.AnyAsync(
                            o => o.OrganizationID != id && o.Acronym != null && o.Acronym.ToLower() == acronymLower,
                            cancellationToken))
                    {
                        return Conflict(new { message = "An organization with this acronym already exists." });
                    }
                }

                var now = DateTime.UtcNow;
                organization.Name = name;
                organization.Acronym = acronym;
                organization.Address = address;
                organization.ContactEmail = contactEmail;
                organization.ContactPhone = contactPhone;
                organization.Description = CleanOptional(request.Description);
                organization.LogoUrl = CleanOptional(request.LogoUrl);
                organization.UpdatedAt = now;

                if (isSuperAdmin && requestedStatus != null && requestedStatus != organization.Status)
                {
                    organization.Status = requestedStatus;
                    if (requestedStatus == OrganizationStatuses.Approved)
                    {
                        organization.ApprovedBy = GetActor();
                        organization.ApprovedAt = now;
                    }
                }

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ToResponse(organization));
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Organization update {OrganizationID} conflicted with an existing record.", id);
                return Conflict(new { message = "An organization with this name or acronym already exists." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update organization {OrganizationID}.", id);
                return StatusCode(500, new { message = "Unable to update organization." });
            }
        }

        [HttpPatch("{id:int}/status")]
        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        public async Task<IActionResult> UpdateOrganizationStatus(
            int id,
            [FromBody] UpdateOrganizationStatusDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var status = OrganizationStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return BadRequest(new
                    {
                        message = "Invalid organization status. Allowed values are Pending, Approved, Rejected, and Inactive."
                    });
                }

                var organization = await _context.Organizations
                    .FirstOrDefaultAsync(o => o.OrganizationID == id, cancellationToken);
                if (organization == null)
                {
                    return NotFound(new { message = "Organization not found." });
                }

                var now = DateTime.UtcNow;
                organization.Status = status;
                organization.UpdatedAt = now;
                if (status == OrganizationStatuses.Approved)
                {
                    organization.ApprovedBy = GetActor();
                    organization.ApprovedAt = now;
                }

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ToResponse(organization));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update organization status for {OrganizationID}.", id);
                return StatusCode(500, new { message = "Unable to update organization status." });
            }
        }

        private Task<User?> GetCurrentUserAsync(CancellationToken cancellationToken)
        {
            var userId = _currentUser.UserId;
            if (string.IsNullOrWhiteSpace(userId))
            {
                return Task.FromResult<User?>(null);
            }

            return _context.Users.FirstOrDefaultAsync(u => u.UserID == userId, cancellationToken);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }

        private static string? CleanOptional(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }

        private static OrganizationResponseDto ToResponse(Organization organization)
        {
            return new OrganizationResponseDto
            {
                OrganizationID = organization.OrganizationID,
                Name = organization.Name,
                Acronym = organization.Acronym,
                Address = organization.Address,
                ContactEmail = organization.ContactEmail,
                ContactPhone = organization.ContactPhone,
                Description = organization.Description,
                LogoUrl = organization.LogoUrl,
                Status = organization.Status,
                CreatedAt = organization.CreatedAt,
                UpdatedAt = organization.UpdatedAt,
                ApprovedBy = organization.ApprovedBy,
                ApprovedAt = organization.ApprovedAt
            };
        }
    }
}
