using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace server.Models
{
    public abstract class User
    {
        [Key]
        [Required]
        [MaxLength(128)]
        public string? UserID { get; set; }

        [Required]
        [MaxLength(50)]
        public string? Email { get; set; }

        [Required]
        [MaxLength(11)]
        public string? ContactNumber { get; set; }

        [Required]
        [MaxLength(50)]
        public string? FirstName { get; set; }

        [Required]
        [MaxLength(50)]
        public string? MiddleName { get; set; }

        [Required]
        [MaxLength(50)]
        public string? LastName { get; set; }

        [MaxLength(5)]
        public string? Suffix { get; set; }

        [NotMapped]
        public string? FullName => $"{FirstName} {MiddleName} {LastName} {Suffix}".Trim();

        [Required]
        public DateTime BirthDate { get; set; }

        [Required]
        [MaxLength(100)]
        public string? Address { get; set; }

        [Required]
        [MaxLength(6)]
        public string? Sex { get; set; }

        [Required]
        [MaxLength(30)]
        public string? EducationalAttainment { get; set; }

        [MaxLength(255)]
        public string? ProfileImageUrl { get; set; }

        [Required]
        [MaxLength(15)]
        public string? Nationality { get; set; }

        [Required]
        [MaxLength(30)]
        public string? Occupation { get; set; }

        public List<string?>? OtherSports { get; set; } = new List<string?>();

        [Required]
        [MaxLength(20)]
        public string? Role { get; set; }

        public DateTime DateRegistered { get; set; } = DateTime.UtcNow;

        public int? TeamID { get; set; }

        [ForeignKey(nameof(TeamID))]
        public Team? TeamAssigned { get; set; }

        public int? OrganizationID { get; set; }

        [ForeignKey(nameof(OrganizationID))]
        [JsonIgnore]
        public Organization? Organization { get; set; }

        [MaxLength(30)]
        public string? PlayerNumber { get; set; }

        [MaxLength(20)]
        public string? MembershipStatus { get; set; } = "Active";

        public DateTime? MembershipExpiresAt { get; set; }
    }
}
