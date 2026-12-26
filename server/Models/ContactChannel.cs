using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    public class ContactChannel
    {
        [Key]
        public int ChannelID { get; set; }

        [Required]
        [MaxLength(100)]
        public string Label { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string Value { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Link { get; set; }

        [MaxLength(50)]
        public string? Icon { get; set; }

        [Required]
        [MaxLength(20)]
        public string DisplayType { get; set; } = ContactChannelDisplayTypes.Card;

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = ContentStatuses.Draft;

        public DateTime? PublishedAt { get; set; }

        public int SortOrder { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
