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
    public class ContentContactController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<ContentContactController> _logger;

        public ContentContactController(
            AppDbContext context,
            ContentLookupService lookup,
            ICurrentUserService currentUser,
            ILogger<ContentContactController> logger)
        {
            _context = context;
            _lookup = lookup;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet("contact-channels")]
        public async Task<IActionResult> GetChannels(CancellationToken cancellationToken = default)
        {
            var channels = await _context.ContactChannels.AsNoTracking()
                .OrderBy(c => c.SortOrder)
                .ThenBy(c => c.ChannelID)
                .ToListAsync(cancellationToken);
            return Ok(channels.Select(ContentMapper.ToChannelAdminDto).ToList());
        }

        [HttpGet("contact-channels/{id:int}")]
        public async Task<IActionResult> GetChannel(int id, CancellationToken cancellationToken = default)
        {
            var channel = await _context.ContactChannels.AsNoTracking()
                .FirstOrDefaultAsync(c => c.ChannelID == id, cancellationToken);
            return channel == null
                ? NotFound(new { message = "Contact channel not found." })
                : Ok(ContentMapper.ToChannelAdminDto(channel));
        }

        [HttpPost("contact-channels")]
        public async Task<IActionResult> CreateChannel(
            [FromBody] ContactChannelRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var validation = ValidateChannel(request);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? ContentStatuses.Draft
                    : validation.Status!;
                var channel = new ContactChannel
                {
                    Label = validation.Label!,
                    Value = validation.Value!,
                    Link = validation.Link,
                    Icon = validation.Icon,
                    DisplayType = validation.DisplayType!,
                    SortOrder = request.SortOrder,
                    Status = status,
                    PublishedAt = status == ContentStatuses.Published ? now : null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.ContactChannels.AddAsync(channel, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
                return CreatedAtAction(nameof(GetChannel), new { id = channel.ChannelID }, ContentMapper.ToChannelAdminDto(channel));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create contact channel.");
                return StatusCode(500, new { message = "Unable to create contact channel." });
            }
        }

        [HttpPut("contact-channels/{id:int}")]
        public async Task<IActionResult> UpdateChannel(
            int id,
            [FromBody] ContactChannelRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var channel = await _context.ContactChannels
                    .FirstOrDefaultAsync(c => c.ChannelID == id, cancellationToken);
                if (channel == null)
                {
                    return NotFound(new { message = "Contact channel not found." });
                }

                var validation = ValidateChannel(request);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? channel.Status
                    : validation.Status!;

                channel.Label = validation.Label!;
                channel.Value = validation.Value!;
                channel.Link = validation.Link;
                channel.Icon = validation.Icon;
                channel.DisplayType = validation.DisplayType!;
                channel.SortOrder = request.SortOrder;
                channel.Status = status;
                if (status == ContentStatuses.Published && channel.PublishedAt == null)
                {
                    channel.PublishedAt = now;
                }

                channel.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToChannelAdminDto(channel));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update contact channel {ChannelID}.", id);
                return StatusCode(500, new { message = "Unable to update contact channel." });
            }
        }

        [HttpPatch("contact-channels/{id:int}/status")]
        public async Task<IActionResult> UpdateChannelStatus(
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

                var channel = await _context.ContactChannels
                    .FirstOrDefaultAsync(c => c.ChannelID == id, cancellationToken);
                if (channel == null)
                {
                    return NotFound(new { message = "Contact channel not found." });
                }

                var now = DateTime.UtcNow;
                channel.Status = status;
                if (status == ContentStatuses.Published && channel.PublishedAt == null)
                {
                    channel.PublishedAt = now;
                }

                channel.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToChannelAdminDto(channel));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update contact channel status {ChannelID}.", id);
                return StatusCode(500, new { message = "Unable to update contact channel status." });
            }
        }

        [HttpDelete("contact-channels/{id:int}")]
        public async Task<IActionResult> DeleteChannel(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var channel = await _context.ContactChannels
                    .FirstOrDefaultAsync(c => c.ChannelID == id, cancellationToken);
                if (channel == null)
                {
                    return NotFound(new { message = "Contact channel not found." });
                }

                _context.ContactChannels.Remove(channel);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "Contact channel deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete contact channel {ChannelID}.", id);
                return StatusCode(500, new { message = "Unable to delete contact channel." });
            }
        }

        [HttpGet("inquiries")]
        public async Task<IActionResult> GetInquiries(
            [FromQuery] int? statusOptionId = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var baseQuery = _context.ContactInquiries.AsNoTracking()
                    .Include(i => i.StatusOption)
                    .AsQueryable();

                var allInquiries = await baseQuery
                    .Select(i => new { i.StatusOptionID })
                    .ToListAsync(cancellationToken);

                var statusOptions = await _context.ContentOptions.AsNoTracking()
                    .Where(o => o.Scope == ContentOptionScopes.InquiryStatus)
                    .OrderBy(o => o.SortOrder)
                    .ThenBy(o => o.OptionID)
                    .ToListAsync(cancellationToken);

                var countsByOption = allInquiries
                    .Where(i => i.StatusOptionID.HasValue)
                    .GroupBy(i => i.StatusOptionID!.Value)
                    .ToDictionary(g => g.Key, g => g.Count());
                var uncategorizedInquiryCount = allInquiries.Count(i => i.StatusOptionID == null);

                var statusCounts = statusOptions.Select(o => new ContactInquiryStatusCountDto
                {
                    OptionID = o.OptionID,
                    Label = o.Name,
                    Color = o.Color,
                    Count = countsByOption.TryGetValue(o.OptionID, out var count) ? count : 0
                }).ToList();

                if (uncategorizedInquiryCount > 0)
                {
                    statusCounts.Add(new ContactInquiryStatusCountDto
                    {
                        OptionID = null,
                        Label = "Uncategorized",
                        Count = uncategorizedInquiryCount
                    });
                }

                var query = baseQuery;
                if (statusOptionId.HasValue)
                {
                    query = query.Where(i => i.StatusOptionID == statusOptionId.Value);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(i =>
                        i.Name.ToLower().Contains(term)
                        || i.Email.ToLower().Contains(term)
                        || i.Subject.ToLower().Contains(term)
                        || i.Message.ToLower().Contains(term));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);
                var total = await query.CountAsync(cancellationToken);
                var items = await query
                    .OrderByDescending(i => i.CreatedAt)
                    .ThenByDescending(i => i.InquiryID)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                return Ok(new ContactInquiryListResponseDto
                {
                    Items = items.Select(ContentMapper.ToInquiryAdminDto).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize,
                    StatusCounts = statusCounts
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load contact inquiries.");
                return StatusCode(500, new { message = "Unable to load contact inquiries." });
            }
        }

        [HttpGet("inquiries/{id:int}")]
        public async Task<IActionResult> GetInquiry(int id, CancellationToken cancellationToken = default)
        {
            var inquiry = await _context.ContactInquiries.AsNoTracking()
                .Include(i => i.StatusOption)
                .FirstOrDefaultAsync(i => i.InquiryID == id, cancellationToken);
            return inquiry == null
                ? NotFound(new { message = "Contact inquiry not found." })
                : Ok(ContentMapper.ToInquiryAdminDto(inquiry));
        }

        [HttpPatch("inquiries/{id:int}")]
        public async Task<IActionResult> UpdateInquiry(
            int id,
            [FromBody] ContactInquiryUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var inquiry = await _context.ContactInquiries
                    .Include(i => i.StatusOption)
                    .FirstOrDefaultAsync(i => i.InquiryID == id, cancellationToken);
                if (inquiry == null)
                {
                    return NotFound(new { message = "Contact inquiry not found." });
                }

                if (request.StatusOptionID.HasValue)
                {
                    var option = await _lookup.GetOptionForScopeAsync(
                        request.StatusOptionID,
                        ContentOptionScopes.InquiryStatus,
                        requireActive: false,
                        cancellationToken,
                        asNoTracking: false);
                    if (option == null)
                    {
                        return BadRequest(new { message = "Selected inquiry status was not found." });
                    }

                    inquiry.StatusOptionID = option.OptionID;
                    inquiry.StatusOption = option;
                    if (request.AdminNotes != null)
                    {
                        inquiry.AdminNotes = ContentHelpers.CleanOptional(request.AdminNotes);
                    }

                    var now = DateTime.UtcNow;
                    inquiry.HandledBy = GetActor();
                    inquiry.HandledAt = now;
                    inquiry.UpdatedAt = now;
                    await _context.SaveChangesAsync(cancellationToken);

                    return Ok(ContentMapper.ToInquiryAdminDto(inquiry));
                }

                if (request.AdminNotes != null)
                {
                    inquiry.AdminNotes = ContentHelpers.CleanOptional(request.AdminNotes);
                }

                var updatedAt = DateTime.UtcNow;
                if (request.AdminNotes != null)
                {
                    inquiry.HandledBy = GetActor();
                    inquiry.HandledAt = updatedAt;
                }

                inquiry.UpdatedAt = updatedAt;
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToInquiryAdminDto(inquiry));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update contact inquiry {InquiryID}.", id);
                return StatusCode(500, new { message = "Unable to update contact inquiry." });
            }
        }

        [HttpDelete("inquiries/{id:int}")]
        public async Task<IActionResult> DeleteInquiry(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var inquiry = await _context.ContactInquiries
                    .FirstOrDefaultAsync(i => i.InquiryID == id, cancellationToken);
                if (inquiry == null)
                {
                    return NotFound(new { message = "Contact inquiry not found." });
                }

                _context.ContactInquiries.Remove(inquiry);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "Contact inquiry deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete contact inquiry {InquiryID}.", id);
                return StatusCode(500, new { message = "Unable to delete contact inquiry." });
            }
        }

        private static (string? Error, string? Label, string? Value, string? Link, string? Icon, string? DisplayType, string? Status)
            ValidateChannel(ContactChannelRequestDto request)
        {
            var label = request.Label?.Trim() ?? string.Empty;
            var value = request.Value?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(label) || string.IsNullOrWhiteSpace(value))
            {
                return ("Label and value are required.", null, null, null, null, null, null);
            }

            if (label.Length > 100 || value.Length > 500)
            {
                return ("Label must be 100 characters or fewer and value 500 characters or fewer.", null, null, null, null, null, null);
            }

            var link = ContentHelpers.CleanOptional(request.Link);
            if (link != null && !IsAllowedLink(link))
            {
                return ("Link must be an http(s), mailto, or tel link, or a root-relative path.", null, null, null, null, null, null);
            }

            string? icon = null;
            if (!string.IsNullOrWhiteSpace(request.Icon))
            {
                icon = ContactChannelIcons.Normalize(request.Icon);
                if (icon == null)
                {
                    return ("Unknown icon selection.", null, null, null, null, null, null);
                }
            }

            var displayType = ContactChannelDisplayTypes.Normalize(request.DisplayType);
            if (displayType == null)
            {
                return ("Unknown contact channel display type.", null, null, null, null, null, null);
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return ("Invalid status. Allowed values are Draft, Published, and Archived.", null, null, null, null, null, null);
                }
            }

            return (null, label, value, link, icon, displayType, status);
        }

        private static bool IsAllowedLink(string value)
        {
            if (value.StartsWith("/", StringComparison.Ordinal) && !value.StartsWith("//", StringComparison.Ordinal))
            {
                return true;
            }

            if (value.StartsWith("#", StringComparison.Ordinal))
            {
                return true;
            }

            if (Uri.TryCreate(value, UriKind.Absolute, out var uri))
            {
                return uri.Scheme == Uri.UriSchemeHttp
                    || uri.Scheme == Uri.UriSchemeHttps
                    || uri.Scheme == Uri.UriSchemeMailto
                    || string.Equals(uri.Scheme, "tel", StringComparison.OrdinalIgnoreCase);
            }

            return false;
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
