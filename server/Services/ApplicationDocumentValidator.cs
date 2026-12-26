using Microsoft.AspNetCore.Http;

namespace server.Services
{
    public sealed record ValidatedApplicationDocument(
        byte[] Content,
        string ContentType,
        string Extension,
        string OriginalFileName,
        long ByteSize);

    public static class ApplicationDocumentValidator
    {
        public const long MaxFileSizeBytes = 10 * 1024 * 1024;

        private static readonly byte[] PdfSignature = { 0x25, 0x50, 0x44, 0x46, 0x2D };
        private static readonly byte[] JpegSignature = { 0xFF, 0xD8, 0xFF };
        private static readonly byte[] PngSignature = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };

        public static async Task<(ValidatedApplicationDocument? Document, string? Error)> ValidateAsync(
            IFormFile? file,
            CancellationToken cancellationToken = default)
        {
            if (file == null)
            {
                return (null, "A document file is required.");
            }

            if (file.Length <= 0)
            {
                return (null, "The uploaded file is empty.");
            }

            if (file.Length > MaxFileSizeBytes)
            {
                return (null, "The file exceeds the 10 MB maximum allowed size.");
            }

            var rawContentType = (file.ContentType ?? string.Empty).Split(';')[0].Trim().ToLowerInvariant();
            if (rawContentType == "image/jpg")
            {
                rawContentType = "image/jpeg";
            }

            string[] allowedExtensions;
            byte[]? signature;
            string canonicalContentType;

            switch (rawContentType)
            {
                case "application/pdf":
                    allowedExtensions = new[] { ".pdf" };
                    signature = PdfSignature;
                    canonicalContentType = "application/pdf";
                    break;
                case "image/jpeg":
                    allowedExtensions = new[] { ".jpg", ".jpeg" };
                    signature = JpegSignature;
                    canonicalContentType = "image/jpeg";
                    break;
                case "image/png":
                    allowedExtensions = new[] { ".png" };
                    signature = PngSignature;
                    canonicalContentType = "image/png";
                    break;
                default:
                    return (null, "Unsupported file type. Only PDF, JPEG, and PNG files are allowed.");
            }

            var sanitizedFileName = SanitizeFileName(file.FileName);
            var extension = Path.GetExtension(sanitizedFileName).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(extension) || !allowedExtensions.Contains(extension))
            {
                return (null, "The file extension does not match the allowed file types (PDF, JPEG, PNG).");
            }

            if (string.IsNullOrWhiteSpace(sanitizedFileName))
            {
                sanitizedFileName = $"document{extension}";
            }

            byte[] content;
            using (var memory = new MemoryStream())
            {
                await file.CopyToAsync(memory, cancellationToken);
                content = memory.ToArray();
            }

            if (content.Length == 0)
            {
                return (null, "The uploaded file is empty.");
            }

            if (content.Length > MaxFileSizeBytes)
            {
                return (null, "The file exceeds the 10 MB maximum allowed size.");
            }

            if (!HasSignature(content, signature))
            {
                return (null, "The file content does not match the declared file type.");
            }

            return (
                new ValidatedApplicationDocument(
                    content,
                    canonicalContentType,
                    extension,
                    sanitizedFileName,
                    content.LongLength),
                null);
        }

        public static string SanitizeFileName(string? fileName)
        {
            var name = (fileName ?? string.Empty).Replace('\\', '/');
            var lastSlash = name.LastIndexOf('/');
            if (lastSlash >= 0)
            {
                name = name[(lastSlash + 1)..];
            }

            name = new string(name.Where(c => !char.IsControl(c)).ToArray()).Trim();
            if (name.Length == 0)
            {
                return string.Empty;
            }

            const int maxLength = 200;
            if (name.Length > maxLength)
            {
                var extension = Path.GetExtension(name);
                if (extension.Length > 20)
                {
                    extension = string.Empty;
                }

                var baseLength = Math.Max(1, maxLength - extension.Length);
                name = name[..baseLength] + extension;
            }

            return name;
        }

        private static bool HasSignature(byte[] content, byte[] signature)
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
