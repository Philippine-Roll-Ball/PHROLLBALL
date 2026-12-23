using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;

[ApiController]
[Route("api/[controller]")]
public class NewsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly ILogger<NewsController> _logger;

    public NewsController(AppDbContext context, ILogger<NewsController> logger)
    {
        _context = context;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetNews()
    {
        try
        {
            var result = await _context.News.AsNoTracking().ToListAsync();
            return Ok(new { result });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load news.");
            return StatusCode(500, new { Error = "An error occurred while loading news." });
        }
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetNewsById(int id)
    {
        try
        {
            var result = await _context.News.AsNoTracking().FirstOrDefaultAsync(n => n.Id == id);
            if (result == null) return NotFound(new { Message = "News is not found" });

            return Ok(new { Message = $"Fetched news with id {id}", result });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load news item {Id}.", id);
            return StatusCode(500, new { Error = "An error occurred while loading the news item." });
        }
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpPost("create")]
    public async Task<IActionResult> CreateNews([FromBody] NewsRequestDto newsRequest)
    {
        try
        {
            var headline = newsRequest.Headline.Trim();
            var body = newsRequest.Body.Trim();

            if (string.IsNullOrWhiteSpace(headline) || string.IsNullOrWhiteSpace(body))
            {
                return BadRequest(new { Error = "Headline and Body are required." });
            }

            var existing = await _context.News
                .FirstOrDefaultAsync(n => n.Headline == headline);
            if (existing is not null)
            {
                return BadRequest(new { Error = "A news item with this headline already exists." });
            }

            var now = DateTime.UtcNow;
            var news = new News
            {
                Headline = headline,
                Body = body,
                CreatedAt = now,
                UpdatedAt = now
            };

            await _context.News.AddAsync(news);
            await _context.SaveChangesAsync();

            return Ok(new { Message = "News created successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create news.");
            return StatusCode(500, new { Error = "Something went wrong while creating the news" });
        }
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpPatch("update/{id}")]
    public async Task<IActionResult> UpdateNews(int id, [FromBody] NewsRequestDto newsRequest)
    {
        try
        {
            var existing = await _context.News.FindAsync(id);
            if (existing == null)
            {
                return NotFound(new { Message = "News cannot be found." });
            }

            var headline = newsRequest.Headline.Trim();
            var body = newsRequest.Body.Trim();

            if (string.IsNullOrWhiteSpace(headline) || string.IsNullOrWhiteSpace(body))
            {
                return BadRequest(new { Error = "Headline and Body are required." });
            }

            existing.Headline = headline;
            existing.Body = body;
            existing.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return Ok(new { Message = "Update on News has been successful!" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to update news item {Id}.", id);
            return StatusCode(500, new { Message = "An error occurred while updating news." });
        }
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpDelete("delete/{id}")]
    public async Task<IActionResult> DeleteNews(int id)
    {
        try
        {
            var existing = await _context.News.FindAsync(id);
            if (existing == null)
            {
                return NotFound(new { Message = "News cannot be found." });
            }

            _context.News.Remove(existing);
            await _context.SaveChangesAsync();

            return Ok(new { Message = "Deletion successful!" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to delete news item {Id}.", id);
            return StatusCode(500, new { Message = "An error occurred while deleting news." });
        }
    }
}
