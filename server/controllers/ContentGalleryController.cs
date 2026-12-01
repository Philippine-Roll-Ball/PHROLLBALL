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
    [Route("api/content/gallery")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentGalleryController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly IGalleryImageStorage _storage;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<ContentGalleryController> _logger;

        public ContentGalleryController(
            AppDbContext context,
            ContentLookupService lookup,
            IGalleryImageStorage storage,
            ICurrentUserService currentUser,
            ILogger<ContentGalleryController> logger)
        {
            _context = context;
            _lookup = lookup;
            _storage = storage;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetImages(
            [FromQuery] string? status = null,
            [FromQuery] int? categoryId = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var query = _context.GalleryImages.AsNoTracking()
                    .Include(g => g.Category)
                    .AsQueryable();

                if (!string.IsNullOrWhiteSpace(status))
                {
                    var normalizedStatus = ContentStatuses.Normalize(status);
                    if (normalizedStatus == null)
                    {
                        return BadRequest(new { message = "Invalid gallery status filter." });
                    }

                    query = query.Where(g => g.Status == normalizedStatus);
                }

                if (categoryId.HasValue)
                {
                    query = query.Where(g => g.CategoryID == categoryId.Value);
                }

                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim().ToLowerInvariant();
                    query = query.Where(g =>
                        g.Title.ToLower().Contains(term)
                        || (g.Caption != null && g.Caption.ToLower().Contains(term))
                        || g.AltText.ToLower().Contains(term));
                }

                var safePage = Math.Max(1, page);
                var safePageSize = Math.Clamp(pageSize, 1, 100);
                var total = await query.CountAsync(cancellationToken);
                var items = await query
                    .OrderBy(g => g.SortOrder)
                    .ThenByDescending(g => g.UploadedAt)
                    .ThenByDescending(g => g.ImageID)
                    .Skip((safePage - 1) * safePageSize)
                    .Take(safePageSize)
                    .ToListAsync(cancellationToken);

                return Ok(new PagedResultDto<GalleryItemResponseDto>
                {
                    Items = items.Select(ContentMapper.ToGalleryDto).ToList(),
                    Total = total,
                    Page = safePage,
                    PageSize = safePageSize
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load gallery images for content management.");
                return StatusCode(500, new { message = "Unable to load gallery images." });
            }
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetImage(int id, CancellationToken cancellationToken = default)
        {
            var image = await _context.GalleryImages.AsNoTracking()
                .Include(g => g.Category)
                .FirstOrDefaultAsync(g => g.ImageID == id, cancellationToken);
            return image == null
                ? NotFound(new { message = "Gallery image not found." })
                : Ok(ContentMapper.ToGalleryDto(image));
        }

        [HttpPost]
        public async Task<IActionResult> CreateImage(
            [FromForm] GalleryUploadRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var hasFile = request.File != null;
                var imageUrl = ContentHelpers.CleanOptional(request.ImageUrl);
                if (!hasFile && string.IsNullOrWhiteSpace(imageUrl))
                {
                    return BadRequest(new { message = "Provide an image file or an image URL." });
                }

                ContentOption? category = null;
                if (request.CategoryID.HasValue)
                {
                    category = await _lookup.GetOptionForScopeAsync(
                        request.CategoryID,
                        ContentOptionScopes.GalleryCategory,
                        requireActive: false,
                        cancellationToken);
                    if (category == null)
                    {
                        return BadRequest(new { message = "Selected gallery category was not found." });
                    }
                }

                string? status = null;
                if (!string.IsNullOrWhiteSpace(request.Status))
                {
                    status = ContentStatuses.Normalize(request.Status);
                    if (status == null)
                    {
                        return BadRequest(new { message = "Invalid gallery status. Allowed values are Draft, Published, and Archived." });
                    }
                }

                var finalStatus = status ?? ContentStatuses.Published;
                string finalImageUrl;
                string? storagePath = null;
                string? contentType = null;
                long byteSize = 0;
                var fallbackTitle = "Gallery image";

                if (request.File != null)
                {
                    var (validated, validationError) = await GalleryImageValidator.ValidateAsync(request.File, cancellationToken);
                    if (validated == null)
                    {
                        return BadRequest(new { message = validationError });
                    }

                    var extension = validated.Extension;
                    storagePath = $"gallery/{DateTime.UtcNow:yyyy}/{Guid.NewGuid():N}{extension}";
                    await using var stream = new MemoryStream(validated.Content, writable: false);
                    finalImageUrl = await _storage.UploadAsync(
                        storagePath,
                        stream,
                        validated.ContentType,
                        cancellationToken);
                    contentType = validated.ContentType;
                    byteSize = validated.ByteSize;
                    fallbackTitle = Path.GetFileNameWithoutExtension(validated.OriginalFileName);
                }
                else
                {
                    if (!IsAllowedImageUrl(imageUrl!))
                    {
                        return BadRequest(new { message = "Image URL must be an http(s) URL or a root-relative path." });
                    }

                    finalImageUrl = imageUrl!;
                }

                var title = ContentHelpers.CleanOptional(request.Title)
                    ?? (string.IsNullOrWhiteSpace(fallbackTitle) ? "Gallery image" : fallbackTitle);
                if (title.Length > 200)
                {
                    return BadRequest(new { message = "Title must be 200 characters or fewer." });
                }

                var altText = ContentHelpers.CleanOptional(request.AltText) ?? title;
                if (altText.Length > 250)
                {
                    return BadRequest(new { message = "Alt text must be 250 characters or fewer." });
                }

                var now = DateTime.UtcNow;
                var image = new GalleryImage
                {
                    Title = title,
                    Caption = ContentHelpers.CleanOptional(request.Caption),
                    AltText = altText,
                    ImageUrl = finalImageUrl,
                    StoragePath = storagePath,
                    ContentType = contentType,
                    ByteSize = byteSize,
                    CategoryID = request.CategoryID,
                    Status = finalStatus,
                    PublishedAt = finalStatus == ContentStatuses.Published ? now : null,
                    SortOrder = request.SortOrder,
                    UploadedBy = GetActor(),
                    UploadedAt = now,
                    UpdatedAt = now
                };

                await _context.GalleryImages.AddAsync(image, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
                var dto = ContentMapper.ToGalleryDto(image);
                dto.CategoryName = category?.Name;
                dto.CategoryColor = category?.Color;
                return CreatedAtAction(nameof(GetImage), new { id = image.ImageID }, dto);
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogError(ex, "Gallery storage is not configured.");
                return StatusCode(500, new { message = "Gallery storage is not configured on the server." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create gallery image.");
                return StatusCode(500, new { message = "Unable to save the gallery image." });
            }
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateImage(
            int id,
            [FromBody] GalleryUpdateRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var image = await _context.GalleryImages
                    .Include(g => g.Category)
                    .FirstOrDefaultAsync(g => g.ImageID == id, cancellationToken);
                if (image == null)
                {
                    return NotFound(new { message = "Gallery image not found." });
                }

                var title = request.Title?.Trim() ?? string.Empty;
                var altText = request.AltText?.Trim() ?? string.Empty;
                if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(altText))
                {
                    return BadRequest(new { message = "Title and alt text are required." });
                }

                if (title.Length > 200 || altText.Length > 250)
                {
                    return BadRequest(new { message = "Title must be 200 characters or fewer and alt text 250 characters or fewer." });
                }

                ContentOption? category = null;
                if (request.CategoryID.HasValue)
                {
                    category = await _lookup.GetOptionForScopeAsync(
                        request.CategoryID,
                        ContentOptionScopes.GalleryCategory,
                        requireActive: false,
                        cancellationToken,
                        asNoTracking: false);
                    if (category == null)
                    {
                        return BadRequest(new { message = "Selected gallery category was not found." });
                    }
                }

                string? status = null;
                if (!string.IsNullOrWhiteSpace(request.Status))
                {
                    status = ContentStatuses.Normalize(request.Status);
                    if (status == null)
                    {
                        return BadRequest(new { message = "Invalid gallery status. Allowed values are Draft, Published, and Archived." });
                    }
                }

                var requestedUrl = ContentHelpers.CleanOptional(request.ImageUrl);
                if (!string.IsNullOrWhiteSpace(requestedUrl))
                {
                    if (!IsAllowedImageUrl(requestedUrl))
                    {
                        return BadRequest(new { message = "Image URL must be an http(s) URL or a root-relative path." });
                    }

                    if (!string.Equals(requestedUrl, image.ImageUrl, StringComparison.Ordinal))
                    {
                        image.ImageUrl = requestedUrl;
                        image.StoragePath = null;
                        image.ContentType = null;
                        image.ByteSize = 0;
                    }
                }

                var now = DateTime.UtcNow;
                var finalStatus = status ?? image.Status;
                image.Title = title;
                image.Caption = ContentHelpers.CleanOptional(request.Caption);
                image.AltText = altText;
                image.CategoryID = request.CategoryID;
                image.Category = category;
                image.Status = finalStatus;
                if (finalStatus == ContentStatuses.Published && image.PublishedAt == null)
                {
                    image.PublishedAt = now;
                }

                image.SortOrder = request.SortOrder;
                image.UpdatedAt = now;

                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToGalleryDto(image));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update gallery image {ImageID}.", id);
                return StatusCode(500, new { message = "Unable to update gallery image." });
            }
        }

        [HttpPatch("{id:int}/status")]
        public async Task<IActionResult> UpdateImageStatus(
            int id,
            [FromBody] GalleryStatusUpdateDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var status = ContentStatuses.Normalize(request.Status);
                if (status == null)
                {
                    return BadRequest(new { message = "Invalid gallery status. Allowed values are Draft, Published, and Archived." });
                }

                var image = await _context.GalleryImages
                    .Include(g => g.Category)
                    .FirstOrDefaultAsync(g => g.ImageID == id, cancellationToken);
                if (image == null)
                {
                    return NotFound(new { message = "Gallery image not found." });
                }

                var now = DateTime.UtcNow;
                image.Status = status;
                if (status == ContentStatuses.Published && image.PublishedAt == null)
                {
                    image.PublishedAt = now;
                }

                image.UpdatedAt = now;
                await _context.SaveChangesAsync(cancellationToken);
                return Ok(ContentMapper.ToGalleryDto(image));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update gallery status {ImageID}.", id);
                return StatusCode(500, new { message = "Unable to update gallery image status." });
            }
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteImage(int id, CancellationToken cancellationToken = default)
        {
            try
            {
                var image = await _context.GalleryImages
                    .FirstOrDefaultAsync(g => g.ImageID == id, cancellationToken);
                if (image == null)
                {
                    return NotFound(new { message = "Gallery image not found." });
                }

                var storagePath = image.StoragePath;
                _context.GalleryImages.Remove(image);
                await _context.SaveChangesAsync(cancellationToken);

                if (!string.IsNullOrWhiteSpace(storagePath))
                {
                    try
                    {
                        await _storage.DeleteAsync(storagePath, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Gallery image {ImageID} was deleted but blob {StoragePath} could not be removed.", id, storagePath);
                    }
                }

                return Ok(new { message = "Gallery image deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete gallery image {ImageID}.", id);
                return StatusCode(500, new { message = "Unable to delete gallery image." });
            }
        }

        private static bool IsAllowedImageUrl(string value)
        {
            if (value.StartsWith("/", StringComparison.Ordinal) && !value.StartsWith("//", StringComparison.Ordinal))
            {
                return true;
            }

            return Uri.TryCreate(value, UriKind.Absolute, out var uri)
                && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
        }

        private string GetActor()
        {
            return _currentUser.Email ?? _currentUser.UserId ?? "system";
        }
    }
}
