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
    [Route("api/content/news")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentNewsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<ContentNewsController> _logger;

        public ContentNewsController(
            AppDbContext context,
            ContentLookupService lookup,
            ICurrentUserService currentUser,
            ILogger<ContentNewsController> logger)
        {
            _context = context;
            _lookup = lookup;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetNews(
            [FromQuery] string? status = null,
            [FromQuery] int? categoryId = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.News.AsNoTracking()
                    .Include(n => n.Category)
                    .AsQueryable();

                if (!string.IsNullOrWhiteSpace(status))
                {
                    var normalizedStatus = ContentStatuses.Normalize(status);
                    if (normalizedStatus == null)
                    {
                        return BadRequest(new { message = "Invalid news status filter." });
                    }

                    query = query.Where(n => n.Status == normalizedStatus);
                }

                if (categoryId.HasValue)
                {
                    query = query.Where(n => n.CategoryID == categoryId.Value);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(n =>
                        n.Headline.ToLower().Contains(term)
                        || n.Body.ToLower().Contains(term)
                        || (n.Excerpt != null && n.Excerpt.ToLower().Contains(term))
                        || (n.Author != null && n.Author.ToLower().Contains(term)));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);
                var total = await query.CountAsync(cancellationToken);
                var items = await query
                    .OrderByDescending(n => n.PublishedAt ?? n.CreatedAt)
                    .ThenByDescending(n => n.Id)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                return Ok(new PagedResultDto<NewsAdminResponseDto>
                {
                    Items = items.Select(ContentMapper.ToNewsAdminDto).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load news for content management.");
                return StatusCode(500, new { message = "Unable to load news." });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetNewsById(int id, CancellationToken cancellationToken = default)
        {
            var news = await _context.News.AsNoTracking()
                .Include(n => n.Category)
                .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
            return news == null
                ? NotFound(new { message = "News item not found." })
                : Ok(ContentMapper.ToNewsAdminDto(news));
        }

        [HttpPost]
        public async Task<IActionResult> CreateNews(
            [FromBody] NewsRequestDto request,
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
                var news = new News
                {
                    Headline = validation.Headline!,
                    Excerpt = ContentHelpers.CleanOptional(request.Excerpt),
                    Body = validation.Body!,
                    ImageUrl = ContentHelpers.CleanOptional(request.ImageUrl),
                    CategoryID = request.CategoryID,
                    Status = status,
                    PublishedAt = request.PublishedAt ?? (status == ContentStatuses.Published ? now : null),
                    Author = string.IsNullOrWhiteSpace(request.Author) ? GetActor() : request.Author.Trim(),
                    CreatedBy = GetActor(),
                    IsFeatured = request.IsFeatured,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.News.AddAsync(news, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                var category = news.CategoryID.HasValue
                    ? await _lookup.GetOptionForScopeAsync(
                        news.CategoryID,
                        ContentOptionScopes.NewsCategory,
                        requireActive: false,
                        cancellationToken)
                    : null;
                var dto = ContentMapper.ToNewsAdminDto(news);
                dto.CategoryName = category?.Name;
                dto.CategoryColor = category?.Color;
                return CreatedAtAction(nameof(GetNewsById), new { id = news.Id }, dto);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create news item.");
                return StatusCode(500, new { message = "Unable to create news item." });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateNews(
            int id,
            [FromBody] NewsRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var news = await _context.News
                    .Include(n => n.Category)
                    .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
                if (news == null)
                {
                    return NotFound(new { message = "News item not found." });
                }

                var validation = await ValidateRequestAsync(request, cancellationToken);
                if (validation.Error != null)
                {
                    return BadRequest(new { message = validation.Error });
                }

                var now = DateTime.UtcNow;
                var status = string.IsNullOrWhiteSpace(request.Status)
                    ? news.Status
                    : validation.Status!;
                var category = request.CategoryID.HasValue
                    ? await _lookup.GetOptionForScopeAsync(
                        request.CategoryID,
                        ContentOptionScopes.NewsCategory,
                        requireActive: false,
                        cancellationToken,
                        asNoTracking: false)
                    : null;

                news.Headline = validation.Headline!;
                news.Excerpt = ContentHelpers.CleanOptional(request.Excerpt);
                news.Body = validation.Body!;
                news.ImageUrl = ContentHelpers.CleanOptional(request.ImageUrl);
                news.CategoryID = request.CategoryID;
                news.Category = category;
                news.Status = status;
                news.PublishedAt = request.PublishedAt
                    ?? news.PublishedAt
                    ?? (status == ContentStatuses.Published ? now : null);
                if (request.Author != null)
                {
                    news.Author = ContentHelpers.CleanOptional(request.Author);
                }

                news.IsFeatured = request.IsFeatured;
                news.UpdatedAt = now;

                await _context.SaveChangesAsync(cancellationToken);

                return Ok(ContentMapper.ToNewsAdminDto(news));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update news item {NewsID}.", id);
                return StatusCode(500, new { message = "Unable to update news item." });
            }
        }

        [HttpPatch("{id:int}/status")]
        public async Task<IActionResult> UpdateNewsStatus(
            int id,
            [FromBody] NewsStatusUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid news status. Allowed values are Draft, Published, and Archived." });
                }

                var news = await _context.News
                    .Include(n => n.Category)
                    .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
                if (news == null)
                {
                    return NotFound(new { message = "News item not found." });
                }

                var now = DateTime.UtcNow;
                news.Status = status;
                if (status == ContentStatuses.Published && news.PublishedAt == null)
                {
                    news.PublishedAt = now;
                }

                news.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToNewsAdminDto(news));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update news status {NewsID}.", id);
                return StatusCode(500, new { message = "Unable to update news status." });
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteNews(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var news = await _context.News.FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
                if (news == null)
                {
                    return NotFound(new { message = "News item not found." });
                }

                _context.News.Remove(news);
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(new { message = "News item deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete news item {NewsID}.", id);
                return StatusCode(500, new { message = "Unable to delete news item." });
            }
        }

        private async Task<(string? Error, string? Headline, string? Body, string? Status)> ValidateRequestAsync(
            NewsRequestDto request,
            CancellationToken cancellationToken)
        {
            var headline = request.Headline?.Trim() ?? string.Empty;
            var body = request.Body?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(headline) || string.IsNullOrWhiteSpace(body))
            {
                return ("Headline and body are required.", null, null, null);
            }

            if (headline.Length > 200)
            {
                return ("Headline must be 200 characters or fewer.", null, null, null);
            }

            if (body.Length > 9999)
            {
                return ("Body must be 9999 characters or fewer.", null, null, null);
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return ("Invalid news status. Allowed values are Draft, Published, and Archived.", null, null, null);
                }
            }

            if (request.CategoryID.HasValue)
            {
                var category = await _lookup.GetOptionForScopeAsync(
                    request.CategoryID,
                    ContentOptionScopes.NewsCategory,
                    requireActive: false,
                    cancellationToken);
                if (category == null)
                {
                    return ("Selected news category was not found.", null, null, null);
                }
            }

            return (null, headline, body, status);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
