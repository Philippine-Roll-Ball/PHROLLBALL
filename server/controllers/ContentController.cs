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
    [Route("api/content")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<ContentController> _logger;

        public ContentController(AppDbContext context, ILogger<ContentController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet("meta")]
        public IActionResult GetMeta()
        {
            return Ok(new ContentMetaDto
            {
                Statuses = ContentStatuses.All,
                OptionScopes = ContentOptionScopes.Definitions
                    .Select(d => new ContentOptionScopeDto
                    {
                        Value = d.Value,
                        Label = d.Label,
                        Description = d.Description
                    })
                    .ToList(),
                StatisticSources = StatisticSources.Definitions
                    .Select(d => new StatisticSourceDto
                    {
                        Value = d.Value,
                        Label = d.Label,
                        Description = d.Description
                    })
                    .ToList(),
                ContactChannelIcons = ContactChannelIcons.All
                    .Select(i => new ContactChannelIconDto { Value = i.Value, Label = i.Label })
                    .ToList(),
                ContactChannelDisplayTypes = new List<ContactChannelDisplayTypeDto>
                {
                    new() { Value = ContactChannelDisplayTypes.Card, Label = "Contact card" },
                    new() { Value = ContactChannelDisplayTypes.Map, Label = "Map embed" }
                }
            });
        }

        [HttpGet("options")]
        public async Task<IActionResult> GetOptions(
            [FromQuery] string? scope = null,
            [FromQuery] bool includeInactive = true,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.ContentOptions.AsNoTracking().AsQueryable();

                if (!string.IsNullOrWhiteSpace(scope))
                {
                    var normalizedScope = ContentOptionScopes.Normalize(scope);
                    if (normalizedScope == null)
                    {
                        return BadRequest(new { message = "Unknown content option scope." });
                    }

                    query = query.Where(o => o.Scope == normalizedScope);
                }

                if (!includeInactive)
                {
                    query = query.Where(o => o.IsActive);
                }

                var options = await query
                    .OrderBy(o => o.Scope)
                    .ThenBy(o => o.SortOrder)
                    .ThenBy(o => o.Name)
                    .ToListAsync(cancellationToken);

                return Ok(options.Select(ContentMapper.ToOptionDto).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load content options.");
                return StatusCode(500, new { message = "Unable to load content options." });
            }
        }

        [HttpGet("options/{id:int}")]
        public async Task<IActionResult> GetOption(int id, CancellationToken cancellationToken = default)
        {
            var option = await _context.ContentOptions.AsNoTracking()
                .FirstOrDefaultAsync(o => o.OptionID == id, cancellationToken);
            return option == null
                ? NotFound(new { message = "Content option not found." })
                : Ok(ContentMapper.ToOptionDto(option));
        }

        [HttpPost("options")]
        public async Task<IActionResult> CreateOption(
            [FromBody] ContentOptionRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var validation = await ValidateOptionAsync(request, null, cancellationToken);
                if (validation.Error != null)
                {
                    return validation.Conflict
                        ? Conflict(new { message = validation.Error })
                        : BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var option = new ContentOption
                {
                    Scope = validation.Scope!,
                    Name = validation.Name!,
                    Slug = validation.Slug!,
                    Description = ContentHelpers.CleanOptional(request.Description),
                    Color = ContentHelpers.CleanOptional(request.Color),
                    SortOrder = request.SortOrder,
                    IsActive = request.IsActive,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.ContentOptions.AddAsync(option, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                return CreatedAtAction(nameof(GetOption), new { id = option.OptionID }, ContentMapper.ToOptionDto(option));
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Content option creation conflicted.");
                return Conflict(new { message = "A content option with this name or slug already exists in that scope." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create content option.");
                return StatusCode(500, new { message = "Unable to create content option." });
            }
        }

        [HttpPut("options/{id:int}")]
        public async Task<IActionResult> UpdateOption(
            int id,
            [FromBody] ContentOptionRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var option = await _context.ContentOptions
                    .FirstOrDefaultAsync(o => o.OptionID == id, cancellationToken);
                if (option == null)
                {
                    return NotFound(new { message = "Content option not found." });
                }

                var validation = await ValidateOptionAsync(request, id, cancellationToken);
                if (validation.Error != null)
                {
                    return validation.Conflict
                        ? Conflict(new { message = validation.Error })
                        : BadRequest(new { message = validation.Error });
                }

                option.Scope = validation.Scope!;
                option.Name = validation.Name!;
                option.Slug = validation.Slug!;
                option.Description = ContentHelpers.CleanOptional(request.Description);
                option.Color = ContentHelpers.CleanOptional(request.Color);
                option.SortOrder = request.SortOrder;
                option.IsActive = request.IsActive;
                option.UpdatedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToOptionDto(option));
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Content option update conflicted for {OptionID}.", id);
                return Conflict(new { message = "A content option with this name or slug already exists in that scope." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update content option {OptionID}.", id);
                return StatusCode(500, new { message = "Unable to update content option." });
            }
        }

        [HttpDelete("options/{id:int}")]
        public async Task<IActionResult> DeleteOption(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var option = await _context.ContentOptions
                    .FirstOrDefaultAsync(o => o.OptionID == id, cancellationToken);
                if (option == null)
                {
                    return NotFound(new { message = "Content option not found." });
                }

                // Null out references explicitly so deletion is safe regardless of
                // whether the database provider performs ON DELETE SET NULL.
                var tournaments = await _context.Tournaments
                    .Where(t => t.CategoryID == id).ToListAsync(cancellationToken);
                foreach (var item in tournaments) item.CategoryID = null;

                var newsItems = await _context.News
                    .Where(n => n.CategoryID == id).ToListAsync(cancellationToken);
                foreach (var item in newsItems) item.CategoryID = null;

                var galleryItems = await _context.GalleryImages
                    .Where(g => g.CategoryID == id).ToListAsync(cancellationToken);
                foreach (var item in galleryItems) item.CategoryID = null;

                var inquiries = await _context.ContactInquiries
                    .Where(i => i.StatusOptionID == id).ToListAsync(cancellationToken);
                foreach (var item in inquiries) item.StatusOptionID = null;

                var registrations = await _context.EventRegistrations
                    .Where(r => r.StatusOptionID == id).ToListAsync(cancellationToken);
                foreach (var item in registrations) item.StatusOptionID = null;

                _context.ContentOptions.Remove(option);
                await _context.SaveChangesAsync(cancellationToken);

                return Ok(new { message = "Content option deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete content option {OptionID}.", id);
                return StatusCode(500, new { message = "Unable to delete content option." });
            }
        }

        private async Task<(string? Error, bool Conflict, string? Scope, string? Name, string? Slug)> ValidateOptionAsync(
            ContentOptionRequestDto request,
            int? excludingId,
            CancellationToken cancellationToken)
        {
            var scope = ContentOptionScopes.Normalize(request.Scope);
            if (scope == null)
            {
                return ("Unknown content option scope.", false, null, null, null);
            }

            var name = request.Name?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(name))
            {
                return ("Name is required.", false, null, null, null);
            }

            if (name.Length > 100)
            {
                return ("Name must be 100 characters or fewer.", false, null, null, null);
            }

            var slug = string.IsNullOrWhiteSpace(request.Slug)
                ? ContentHelpers.Slugify(name)
                : ContentHelpers.Slugify(request.Slug);
            if (slug.Length > 100)
            {
                return ("Slug must be 100 characters or fewer.", false, null, null, null);
            }

            var slugLower = slug.ToLowerInvariant();
            var nameLower = name.ToLowerInvariant();
            var duplicate = await _context.ContentOptions.AnyAsync(
                o => o.Scope == scope
                    && (excludingId == null || o.OptionID != excludingId.Value)
                    && (o.Slug.ToLower() == slugLower || o.Name.ToLower() == nameLower),
                cancellationToken);

            if (duplicate)
            {
                return ("A content option with this name or slug already exists in that scope.", true, null, null, null);
            }

            return (null, false, scope, name, slug);
        }
    }
}
