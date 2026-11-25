using System.ComponentModel.DataAnnotations;

namespace server.DTOs
{
    public class NewsRequestDto
    {
        [Required]
        [MaxLength(200)]
        public string Headline { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Excerpt { get; set; }

        [Required]
        [MaxLength(9999)]
        public string Body { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public int? CategoryID { get; set; }

        [MaxLength(20)]
        public string? Status { get; set; }

        public DateTime? PublishedAt { get; set; }

        [MaxLength(128)]
        public string? Author { get; set; }

        public bool IsFeatured { get; set; }
    }
}
