using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

[ApiController]
[Route("api/[controller]")]
public class NewsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly ContentLookupService _lookup;
    private readonly ICurrentUserService _currentUser;
    private readonly ILogger<NewsController> _logger;

    public NewsController(
        AppDbContext context,
        ContentLookupService lookup,
        ICurrentUserService currentUser,
        ILogger<NewsController> logger)
    {
        _context = context;
        _lookup = lookup;
        _currentUser = currentUser;
        _logger = logger;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetNews(
        [FromQuery] int? categoryId = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var query = _context.News.AsNoTracking()
                .Include(n => n.Category)
                .Where(n => n.Status == ContentStatuses.Published);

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
                    || (n.Excerpt != null && n.Excerpt.ToLower().Contains(term)));
            }

            var items = await query
                .OrderByDescending(n => n.PublishedAt ?? n.CreatedAt)
                .ThenByDescending(n => n.Id)
                .ToListAsync(cancellationToken);

            return Ok(new { result = items.Select(n => ContentMapper.ToPublicNewsDto(n, includeBody: false)).ToList() });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load public news.");
            return StatusCode(500, new { message = "An error occurred while loading news." });
        }
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetNewsById(int id, CancellationToken cancellationToken = default)
    {
        try
        {
            var news = await _context.News.AsNoTracking()
                .Include(n => n.Category)
                .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
            if (news == null || news.Status != ContentStatuses.Published)
            {
                return NotFound(new { message = "News is not found" });
            }

            return Ok(new
            {
                message = $"Fetched news with id {id}",
                result = ContentMapper.ToPublicNewsDto(news, includeBody: true)
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load news item {Id}.", id);
            return StatusCode(500, new { message = "An error occurred while loading the news item." });
        }
    }

    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    [HttpPost("create")]
    public async Task<IActionResult> CreateNews([FromBody] NewsRequestDto newsRequest, CancellationToken cancellationToken = default)
    {
        try
        {
            var headline = newsRequest.Headline?.Trim() ?? string.Empty;
            var body = newsRequest.Body?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(headline) || string.IsNullOrWhiteSpace(body))
            {
                return BadRequest(new { message = "Headline and Body are required." });
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(newsRequest.Status))
            {
                status = ContentStatuses.Normalize(newsRequest.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid news status. Allowed values are Draft, Published, and Archived." });
                }
            }

            ContentOption? category = null;
            if (newsRequest.CategoryID.HasValue)
            {
                category = await _lookup.GetOptionForScopeAsync(
                    newsRequest.CategoryID,
                    ContentOptionScopes.NewsCategory,
                    requireActive: false,
                    cancellationToken);
                if (category == null)
                {
                    return BadRequest(new { message = "Selected news category was not found." });
                }
            }

            var now = DateTime.UtcNow;
            var finalStatus = status ?? ContentStatuses.Draft;
            var news = new News
            {
                Headline = headline,
                Excerpt = ContentHelpers.CleanOptional(newsRequest.Excerpt),
                Body = body,
                ImageUrl = ContentHelpers.CleanOptional(newsRequest.ImageUrl),
                CategoryID = newsRequest.CategoryID,
                Status = finalStatus,
                PublishedAt = newsRequest.PublishedAt ?? (finalStatus == ContentStatuses.Published ? now : null),
                Author = string.IsNullOrWhiteSpace(newsRequest.Author) ? GetActor() : newsRequest.Author.Trim(),
                CreatedBy = GetActor(),
                IsFeatured = newsRequest.IsFeatured,
                CreatedAt = now,
                UpdatedAt = now
            };

            await _context.News.AddAsync(news, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);
            var dto = ContentMapper.ToNewsAdminDto(news);
            dto.CategoryName = category?.Name;
            dto.CategoryColor = category?.Color;

            return Ok(new { message = "News created successfully.", result = dto });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create news.");
            return StatusCode(500, new { message = "Something went wrong while creating the news" });
        }
    }

    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    [HttpPatch("update/{id:int}")]
    public async Task<IActionResult> UpdateNews(int id, [FromBody] NewsRequestDto newsRequest, CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _context.News
                .Include(n => n.Category)
                .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
            if (existing == null)
            {
                return NotFound(new { message = "News cannot be found." });
            }

            var headline = newsRequest.Headline?.Trim() ?? string.Empty;
            var body = newsRequest.Body?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(headline) || string.IsNullOrWhiteSpace(body))
            {
                return BadRequest(new { message = "Headline and Body are required." });
            }

            string? status = null;
            if (!string.IsNullOrWhiteSpace(newsRequest.Status))
            {
                status = ContentStatuses.Normalize(newsRequest.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid news status. Allowed values are Draft, Published, and Archived." });
                }
            }

            ContentOption? category = null;
            if (newsRequest.CategoryID.HasValue)
            {
                category = await _lookup.GetOptionForScopeAsync(
                    newsRequest.CategoryID,
                    ContentOptionScopes.NewsCategory,
                    requireActive: false,
                    cancellationToken,
                    asNoTracking: false);
                if (category == null)
                {
                    return BadRequest(new { message = "Selected news category was not found." });
                }
            }

            var now = DateTime.UtcNow;
            var finalStatus = status ?? existing.Status;
            existing.Headline = headline;
            existing.Excerpt = ContentHelpers.CleanOptional(newsRequest.Excerpt);
            existing.Body = body;
            existing.ImageUrl = ContentHelpers.CleanOptional(newsRequest.ImageUrl);
            existing.CategoryID = newsRequest.CategoryID;
            existing.Category = category;
            existing.Status = finalStatus;
            existing.PublishedAt = newsRequest.PublishedAt
                ?? existing.PublishedAt
                ?? (finalStatus == ContentStatuses.Published ? now : null);
            if (newsRequest.Author != null)
            {
                existing.Author = ContentHelpers.CleanOptional(newsRequest.Author);
            }

            existing.IsFeatured = newsRequest.IsFeatured;
            existing.UpdatedAt = now;

            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "Update on News has been successful!", result = ContentMapper.ToNewsAdminDto(existing) });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to update news item {Id}.", id);
            return StatusCode(500, new { message = "An error occurred while updating news." });
        }
    }

    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    [HttpDelete("delete/{id:int}")]
    public async Task<IActionResult> DeleteNews(int id, CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _context.News.FirstOrDefaultAsync(n => n.Id == id, cancellationToken);
            if (existing == null)
            {
                return NotFound(new { message = "News cannot be found." });
            }

            _context.News.Remove(existing);
            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "Deletion successful!" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to delete news item {Id}.", id);
            return StatusCode(500, new { message = "An error occurred while deleting news." });
        }
    }

    private string GetActor()
    {
        return _currentUser.Email ?? _currentUser.UserId ?? "system";
    }
}
