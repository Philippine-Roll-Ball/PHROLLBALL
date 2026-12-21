using System.ComponentModel.DataAnnotations;

namespace server.DTOs
{
    public class UpdatePlayerDto
    {
        [MaxLength(50)]
        public string? FirstName { get; set; }

        [MaxLength(50)]
        public string? MiddleName { get; set; }

        [MaxLength(50)]
        public string? LastName { get; set; }

        [MaxLength(5)]
        public string? Suffix { get; set; }

        [MaxLength(11)]
        public string? ContactNumber { get; set; }

        public DateTime? BirthDate { get; set; }

        [MaxLength(100)]
        public string? Address { get; set; }

        [MaxLength(6)]
        public string? Sex { get; set; }

        [MaxLength(30)]
        public string? EducationalAttainment { get; set; }

        [MaxLength(255)]
        public string? ProfileImageUrl { get; set; }

        [MaxLength(15)]
        public string? Nationality { get; set; }

        [MaxLength(30)]
        public string? Occupation { get; set; }

        public List<string?>? OtherSports { get; set; }

        public int? OrganizationID { get; set; }
    }

    public class PlayerRecordDto
    {
        public string UserID { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string MiddleName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Suffix { get; set; }
        public string ContactNumber { get; set; } = string.Empty;
        public DateTime BirthDate { get; set; }
        public string Address { get; set; } = string.Empty;
        public string Sex { get; set; } = string.Empty;
        public string EducationalAttainment { get; set; } = string.Empty;
        public string? ProfileImageUrl { get; set; }
        public string Nationality { get; set; } = string.Empty;
        public string Occupation { get; set; } = string.Empty;
        public List<string?> OtherSports { get; set; } = new();
        public string Role { get; set; } = string.Empty;
        public DateTime DateRegistered { get; set; }
        public string? PlayerNumber { get; set; }
        public string? MembershipStatus { get; set; }
        public DateTime? MembershipExpiresAt { get; set; }
        public int? OrganizationID { get; set; }
        public string? OrganizationName { get; set; }
        public int? TeamID { get; set; }
        public string? TeamName { get; set; }
    }
}
