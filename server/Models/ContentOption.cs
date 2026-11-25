using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    /// <summary>
    /// Admin-managed lookup values. Scopes identify the content area (event
    /// categories, news categories, gallery categories, inquiry statuses, and
    /// event registration statuses) so administrators control the taxonomy.
    /// </summary>
    public class ContentOption
    {
        [Key]
        public int OptionID { get; set; }

        [Required]
        [MaxLength(30)]
        public string Scope { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Slug { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        [MaxLength(20)]
        public string? Color { get; set; }

        public int SortOrder { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
