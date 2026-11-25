using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    public class EventRegistration
    {
        [Key]
        public int RegistrationID { get; set; }

        public int TournamentID { get; set; }

        public Tournament? Tournament { get; set; }

        public int OrganizationID { get; set; }

        public Organization? Organization { get; set; }

        public int? StatusOptionID { get; set; }

        public ContentOption? StatusOption { get; set; }

        [MaxLength(1000)]
        public string? Notes { get; set; }

        [MaxLength(128)]
        public string? RegisteredBy { get; set; }

        public DateTime RegisteredAt { get; set; } = DateTime.UtcNow;

        [MaxLength(128)]
        public string? ReviewedBy { get; set; }

        public DateTime? ReviewedAt { get; set; }

        [MaxLength(1000)]
        public string? ReviewRemarks { get; set; }

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public List<EventRegistrationPlayer> Players { get; set; } = new();
    }

    public class EventRegistrationPlayer
    {
        [Key]
        public int RegistrationPlayerID { get; set; }

        public int RegistrationID { get; set; }

        public EventRegistration? Registration { get; set; }

        [Required]
        [MaxLength(128)]
        public string PlayerUserID { get; set; } = string.Empty;

        public User? Player { get; set; }
    }
}
