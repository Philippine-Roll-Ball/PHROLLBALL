using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    public class PublicStatistic
    {
        [Key]
        public int StatisticID { get; set; }

        [Required]
        [MaxLength(100)]
        public string Label { get; set; } = string.Empty;

        [MaxLength(250)]
        public string? Description { get; set; }

        [Required]
        [MaxLength(40)]
        public string Source { get; set; } = StatisticSources.Custom;

        [MaxLength(50)]
        public string? CustomValue { get; set; }

        [MaxLength(20)]
        public string? Suffix { get; set; }

        [MaxLength(50)]
        public string? Icon { get; set; }

        public int SortOrder { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = ContentStatuses.Draft;

        public DateTime? PublishedAt { get; set; }

        [MaxLength(128)]
        public string? CreatedBy { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
