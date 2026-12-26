using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace server.DTOs
{
    public class QrRegisterRequestDto
    {
        [Required]
        [MaxLength(50)]
        public string EntityType { get; set; } = string.Empty;

        [Required]
        [MaxLength(200)]
        public string Data { get; set; } = string.Empty;

        [Required]
        [MaxLength(256)]
        public string SecurityToken { get; set; } = string.Empty;

        [MaxLength(256)]
        public string? CreatedByEmail { get; set; }

        public JsonElement? Content { get; set; }
    }

    public class QrBulkRegisterRequestDto
    {
        public List<QrBulkItemRequestDto> Items { get; set; } = new();
    }

    public class QrBulkItemRequestDto
    {
        public string? EntityType { get; set; }
        public string? Data { get; set; }
        public string? SecurityToken { get; set; }
        public string? CreatedByEmail { get; set; }
        public JsonElement? Content { get; set; }
    }

    public class QrBulkResultItemDto
    {
        public string Data { get; set; } = string.Empty;
        public bool Success { get; set; }
        public string? Message { get; set; }
        public Dictionary<string, string>? Errors { get; set; }
    }

    public class QrVerifyResponseDto
    {
        public bool Valid { get; set; }
        public string Message { get; set; } = string.Empty;
        public QrVerifyRecordDto? Record { get; set; }
    }

    public class QrVerifyRecordDto
    {
        public string EntityType { get; set; } = string.Empty;
        public string Data { get; set; } = string.Empty;
        public DateTime? CreatedAt { get; set; }
        public int ContentVersion { get; set; }
        public Dictionary<string, string>? Content { get; set; }
    }
}
