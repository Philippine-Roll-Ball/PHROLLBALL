using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace server.Models
{
    /// <summary>
    /// SQL-backed gallery metadata. Image binaries live in Azure Blob Storage;
    /// this record stores the public URL, blob name, and admin-managed metadata.
    /// </summary>
    public class GalleryImage
    {
        [Key]
        public int ImageID { get; set; }

        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Caption { get; set; }

        [Required]
        [MaxLength(250)]
        public string AltText { get; set; } = string.Empty;

        [Required]
        [MaxLength(1000)]
        public string ImageUrl { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? StoragePath { get; set; }

        [MaxLength(100)]
        public string? ContentType { get; set; }

        public long ByteSize { get; set; }

        public int? CategoryID { get; set; }

        [ForeignKey(nameof(CategoryID))]
        public ContentOption? Category { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = ContentStatuses.Draft;

        public DateTime? PublishedAt { get; set; }

        public int SortOrder { get; set; }

        [MaxLength(128)]
        public string? UploadedBy { get; set; }

        public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
