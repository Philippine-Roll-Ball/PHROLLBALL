using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using server.Services;

namespace server.Controllers
{
    [ApiController]
    [Route("api/content/media")]
    [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
    public class ContentMediaController : ControllerBase
    {
        private readonly IGalleryImageStorage _storage;
        private readonly ILogger<ContentMediaController> _logger;

        public ContentMediaController(
            IGalleryImageStorage storage,
            ILogger<ContentMediaController> logger)
        {
            _storage = storage;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> UploadImage(
            [FromForm] IFormFile? file,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var (validated, error) = await GalleryImageValidator.ValidateAsync(file, cancellationToken);
                if (validated == null)
                {
                    return BadRequest(new { message = error });
                }

                var storagePath = $"content/{DateTime.UtcNow:yyyy}/{Guid.NewGuid():N}{validated.Extension}";
                await using var stream = new MemoryStream(validated.Content, writable: false);
                var url = await _storage.UploadAsync(storagePath, stream, validated.ContentType, cancellationToken);

                return Ok(new
                {
                    url,
                    storagePath,
                    contentType = validated.ContentType,
                    byteSize = validated.ByteSize
                });
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogError(ex, "Content image storage is not configured.");
                return StatusCode(500, new { message = "Image storage is not configured on the server." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to upload content image.");
                return StatusCode(500, new { message = "Unable to upload the image." });
            }
        }
    }
}
