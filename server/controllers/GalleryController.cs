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
    [Route("api/[controller]")]
    public class GalleryController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IGalleryImageStorage _storage;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<GalleryController> _logger;

        public GalleryController(
            AppDbContext context,
            IGalleryImageStorage storage,
            ICurrentUserService currentUser,
            ILogger<GalleryController> logger)
        {
            _context = context;
            _storage = storage;
            _currentUser = currentUser;
            _logger = logger;
        }

        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> GetPublishedImages(CancellationToken cancellationToken = default)
        {
            try
            {
                var images = await _context.GalleryImages.AsNoTracking()
                    .Include(g => g.Category)
                    .Where(g => g.Status == ContentStatuses.Published)
                    .OrderBy(g => g.SortOrder)
                    .ThenByDescending(g => g.UploadedAt)
                    .ThenByDescending(g => g.ImageID)
                    .ToListAsync(cancellationToken);

                return Ok(images.Select(ContentMapper.ToPublicGalleryDto).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load public gallery images.");
                return StatusCode(500, new { message = "Unable to load gallery images." });
            }
        }

        /// <summary>
        /// Legacy gallery listing route kept for compatibility with the old admin
        /// page. It now reads the unified SQL-backed managed gallery.
        /// </summary>
        [HttpGet("a")]
        [AllowAnonymous]
        public async Task<IActionResult> GetGalleryImages(CancellationToken cancellationToken = default)
        {
            try
            {
                var images = await _context.GalleryImages.AsNoTracking()
                    .Include(g => g.Category)
                    .Where(g => g.Status == ContentStatuses.Published)
                    .OrderBy(g => g.SortOrder)
                    .ThenByDescending(g => g.UploadedAt)
                    .ThenByDescending(g => g.ImageID)
                    .ToListAsync(cancellationToken);

                var result = images.Select(g => new
                {
                    id = g.ImageID.ToString(),
                    imageId = g.ImageID,
                    imageUrl = g.ImageUrl,
                    title = g.Title,
                    caption = g.Caption,
                    altText = g.AltText,
                    categoryName = g.Category?.Name,
                    uploadedBy = g.UploadedBy ?? "Unknown",
                    uploadDate = g.UploadedAt,
                    uploadedAt = g.UploadedAt,
                    mimeType = g.ContentType ?? "application/octet-stream",
                    byteSize = g.ByteSize
                }).ToList();

                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load legacy gallery listing.");
                return StatusCode(500, new { message = "An error occurred while loading gallery images." });
            }
        }

        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        [HttpPost("upload")]
        public async Task<IActionResult> UploadGalleryImage(
            [FromForm] BulkGallery galleryUploadRequest,
            CancellationToken cancellationToken = default)
        {
            if (galleryUploadRequest.Files == null || galleryUploadRequest.Files.Count == 0)
            {
                return BadRequest(new { message = "No file uploaded." });
            }

            try
            {
                string? status = null;
                if (!string.IsNullOrWhiteSpace(galleryUploadRequest.Status))
                {
                    status = ContentStatuses.Normalize(galleryUploadRequest.Status);
                    if (status == null)
                    {
                        return BadRequest(new { message = "Invalid gallery status. Allowed values are Draft, Published, and Archived." });
                    }
                }

                var finalStatus = status ?? ContentStatuses.Published;
                ContentOption? category = null;
                if (galleryUploadRequest.CategoryID.HasValue)
                {
                    category = await _context.ContentOptions.AsNoTracking()
                        .FirstOrDefaultAsync(
                            o => o.OptionID == galleryUploadRequest.CategoryID.Value
                                && o.Scope == ContentOptionScopes.GalleryCategory,
                            cancellationToken);
                    if (category == null)
                    {
                        return BadRequest(new { message = "Selected gallery category was not found." });
                    }
                }

                var validatedFiles = new List<(IFormFile Original, ValidatedGalleryImage Validated)>();
                foreach (var file in galleryUploadRequest.Files)
                {
                    if (file.Length == 0) continue;

                    var (validated, error) = await GalleryImageValidator.ValidateAsync(file, cancellationToken);
                    if (validated == null)
                    {
                        return BadRequest(new { message = error });
                    }

                    validatedFiles.Add((file, validated));
                }

                if (validatedFiles.Count == 0)
                {
                    return BadRequest(new { message = "No non-empty image files were uploaded." });
                }

                var now = DateTime.UtcNow;
                var uploadResults = new List<object>();
                var images = new List<GalleryImage>();
                foreach (var (original, validated) in validatedFiles)
                {
                    var storagePath = $"gallery/{now:yyyy}/{Guid.NewGuid():N}{validated.Extension}";
                    await using var stream = new MemoryStream(validated.Content, writable: false);
                    var imageUrl = await _storage.UploadAsync(storagePath, stream, validated.ContentType, cancellationToken);
                    var title = Path.GetFileNameWithoutExtension(validated.OriginalFileName);
                    if (string.IsNullOrWhiteSpace(title))
                    {
                        title = "Gallery image";
                    }

                    var image = new GalleryImage
                    {
                        Title = title.Length > 200 ? title[..200] : title,
                        AltText = title.Length > 250 ? title[..250] : title,
                        ImageUrl = imageUrl,
                        StoragePath = storagePath,
                        ContentType = validated.ContentType,
                        ByteSize = validated.ByteSize,
                        CategoryID = category?.OptionID,
                        Status = finalStatus,
                        PublishedAt = finalStatus == ContentStatuses.Published ? now : null,
                        UploadedBy = _currentUser.Email ?? galleryUploadRequest.UploadedBy ?? "admin",
                        UploadedAt = now,
                        UpdatedAt = now
                    };

                    images.Add(image);
                }

                await _context.GalleryImages.AddRangeAsync(images, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                foreach (var image in images)
                {
                    uploadResults.Add(new
                    {
                        OriginalFileName = image.Title,
                        ImageId = image.ImageID,
                        Url = image.ImageUrl
                    });
                }

                return Ok(new
                {
                    message = $"Successfully uploaded {images.Count} image(s)",
                    results = uploadResults
                });
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogError(ex, "Gallery storage is not configured.");
                return StatusCode(500, new { message = "Gallery storage is not configured on the server." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to upload gallery images.");
                return StatusCode(500, new { message = "An error occurred while uploading the images." });
            }
        }

        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        [HttpPost("delete-bulk")]
        public async Task<IActionResult> DeleteGalleryImages(
            [FromBody] List<string> documentIds,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var ids = new List<int>();
                foreach (var rawId in documentIds ?? new List<string>())
                {
                    if (int.TryParse(rawId, out var parsedId))
                    {
                        ids.Add(parsedId);
                    }
                }

                var images = await _context.GalleryImages
                    .Where(g => ids.Contains(g.ImageID))
                    .ToListAsync(cancellationToken);

                if (images.Count == 0)
                {
                    return Ok(new { message = "No matching gallery images were found." });
                }

                var storagePaths = images.Where(i => !string.IsNullOrWhiteSpace(i.StoragePath))
                    .Select(i => i.StoragePath!)
                    .ToList();
                _context.GalleryImages.RemoveRange(images);
                await _context.SaveChangesAsync(cancellationToken);

                foreach (var storagePath in storagePaths)
                {
                    try
                    {
                        await _storage.DeleteAsync(storagePath, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Gallery blob {StoragePath} could not be removed after deleting its record.", storagePath);
                    }
                }

                return Ok(new { message = "Selected images were deleted." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete gallery images in bulk.");
                return StatusCode(500, new { message = "An error occurred while deleting gallery images." });
            }
        }
    }
}
