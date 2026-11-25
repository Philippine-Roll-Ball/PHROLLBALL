using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using server.Models;

public class News
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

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

    [ForeignKey(nameof(CategoryID))]
    public ContentOption? Category { get; set; }

    [Required]
    [MaxLength(20)]
    public string Status { get; set; } = ContentStatuses.Draft;

    public DateTime? PublishedAt { get; set; }

    [MaxLength(128)]
    public string? Author { get; set; }

    [MaxLength(128)]
    public string? CreatedBy { get; set; }

    public bool IsFeatured { get; set; }

    [Required]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
