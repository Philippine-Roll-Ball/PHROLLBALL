using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace server.Models
{
    /// <summary>
    /// Extended event record. The existing Tournaments table is retained for
    /// backwards compatibility while Phase 3 adds event publishing, scheduling,
    /// categorization, and organization registration fields.
    /// </summary>
    public class Tournament
    {
        [Key]
        public int? TournamentID { get; set; }

        [Required]
        [MaxLength(200)]
        public string? TournamentName { get; set; }

        [MaxLength(4000)]
        public string? Description { get; set; }

        public DateTime? StartDate { get; set; }

        public DateTime? EndDate { get; set; }

        public DateTime? DateCreated { get; set; }

        public int? Duration { get; set; }

        [MaxLength(250)]
        public string? Location { get; set; }

        [Required]
        [MaxLength(100)]
        public string? TournamentType { get; set; }

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public int? CategoryID { get; set; }

        [ForeignKey(nameof(CategoryID))]
        [JsonIgnore]
        public ContentOption? Category { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = ContentStatuses.Draft;

        public DateTime? PublishedAt { get; set; }

        public bool RegistrationEnabled { get; set; } = true;

        public DateTime? RegistrationDeadline { get; set; }

        [MaxLength(128)]
        public string? CreatedBy { get; set; }

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public List<TournamentTeam>? TournamentTeams { get; set; }

        public List<EventRegistration> Registrations { get; set; } = new();
    }
}
