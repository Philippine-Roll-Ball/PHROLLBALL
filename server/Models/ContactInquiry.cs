using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    public class ContactInquiry
    {
        [Key]
        public int InquiryID { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [MaxLength(20)]
        public string? Phone { get; set; }

        [Required]
        [MaxLength(150)]
        public string Subject { get; set; } = string.Empty;

        [Required]
        [MaxLength(4000)]
        public string Message { get; set; } = string.Empty;

        public int? StatusOptionID { get; set; }

        public ContentOption? StatusOption { get; set; }

        [MaxLength(2000)]
        public string? AdminNotes { get; set; }

        [MaxLength(128)]
        public string? HandledBy { get; set; }

        public DateTime? HandledAt { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
