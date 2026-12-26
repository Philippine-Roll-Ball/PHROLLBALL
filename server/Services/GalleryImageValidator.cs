using Microsoft.AspNetCore.Http;

namespace server.Services
{
    public sealed record ValidatedGalleryImage(
        byte[] Content,
        string ContentType,
        string Extension,
        string OriginalFileName,
        long ByteSize);

    public static class GalleryImageValidator
    {
        public const long MaxFileSizeBytes = 10 * 1024 * 1024;

        private static readonly byte[] JpegSignature = { 0xFF, 0xD8, 0xFF };
        private static readonly byte[] PngSignature = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        private static readonly byte[] Gif87Signature = { 0x47, 0x49, 0x46, 0x38, 0x37, 0x61 };
        private static readonly byte[] Gif89Signature = { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61 };
        private static readonly byte[] RiffSignature = { 0x52, 0x49, 0x46, 0x46 };
        private static readonly byte[] WebpSignature = { 0x57, 0x45, 0x42, 0x50 };

        public static async Task<(ValidatedGalleryImage? Image, string? Error)> ValidateAsync(
            IFormFile? file,
            CancellationToken cancellationToken = default)
        {
            if (file == null)
            {
                return (null, "An image file is required.");
            }

            if (file.Length <= 0)
            {
                return (null, "The uploaded image is empty.");
            }

            if (file.Length > MaxFileSizeBytes)
            {
                return (null, "The image exceeds the 10 MB maximum allowed size.");
            }

            var rawContentType = (file.ContentType ?? string.Empty).Split(';')[0].Trim().ToLowerInvariant();
            if (rawContentType == "image/jpg")
            {
                rawContentType = "image/jpeg";
            }

            string[] allowedExtensions;
            string canonicalContentType;
            switch (rawContentType)
            {
                case "image/jpeg":
                    allowedExtensions = new[] { ".jpg", ".jpeg" };
                    canonicalContentType = "image/jpeg";
                    break;
                case "image/png":
                    allowedExtensions = new[] { ".png" };
                    canonicalContentType = "image/png";
                    break;
                case "image/webp":
                    allowedExtensions = new[] { ".webp" };
                    canonicalContentType = "image/webp";
                    break;
                case "image/gif":
                    allowedExtensions = new[] { ".gif" };
                    canonicalContentType = "image/gif";
                    break;
                default:
                    return (null, "Unsupported image type. Only JPEG, PNG, WebP, and GIF images are allowed.");
            }

            var sanitizedFileName = ApplicationDocumentValidator.SanitizeFileName(file.FileName);
            var extension = Path.GetExtension(sanitizedFileName).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(extension) || !allowedExtensions.Contains(extension))
            {
                return (null, "The image extension does not match the allowed image types (JPEG, PNG, WebP, GIF).");
            }

            if (string.IsNullOrWhiteSpace(sanitizedFileName))
            {
                sanitizedFileName = $"image{extension}";
            }

            byte[] content;
            using (var memory = new MemoryStream())
            {
                await file.CopyToAsync(memory, cancellationToken);
                content = memory.ToArray();
            }

            if (content.Length == 0)
            {
                return (null, "The uploaded image is empty.");
            }

            if (content.Length > MaxFileSizeBytes)
            {
                return (null, "The image exceeds the 10 MB maximum allowed size.");
            }

            var validSignature = canonicalContentType switch
            {
                "image/jpeg" => StartsWith(content, JpegSignature),
                "image/png" => StartsWith(content, PngSignature),
                "image/gif" => StartsWith(content, Gif87Signature) || StartsWith(content, Gif89Signature),
                "image/webp" => content.Length >= 12
                    && StartsWith(content, RiffSignature)
                    && content.AsSpan(8, 4).SequenceEqual(WebpSignature),
                _ => false
            };

            if (!validSignature)
            {
                return (null, "The image content does not match the declared file type.");
            }

            return (
                new ValidatedGalleryImage(
                    content,
                    canonicalContentType,
                    extension,
                    sanitizedFileName,
                    content.LongLength),
                null);
        }

        private static bool StartsWith(byte[] content, byte[] signature)
        {
            if (content.Length < signature.Length)
            {
                return false;
            }

            for (var i = 0; i < signature.Length; i++)
            {
                if (content[i] != signature[i])
                {
                    return false;
                }
            }

            return true;
        }
    }
}
