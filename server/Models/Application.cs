using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace server.Models
{
    public class Application
    {
        [Key]
        public int ApplicationID { get; set; }

        [Required]
        [MaxLength(20)]
        public string Type { get; set; } = string.Empty;

        [Required]
        [MaxLength(128)]
        public string ApplicantFirebaseUid { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string ApplicantEmail { get; set; } = string.Empty;

        [MaxLength(128)]
        public string? ApplicantUserID { get; set; }

        [ForeignKey(nameof(ApplicantUserID))]
        public User? ApplicantUser { get; set; }

        public int? OrganizationID { get; set; }

        [ForeignKey(nameof(OrganizationID))]
        public Organization? Organization { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Draft";

        [Required]
        public string PayloadJson { get; set; } = "{}";

        public DateTime? SubmittedAt { get; set; }

        [MaxLength(128)]
        public string? ReviewedBy { get; set; }

        public DateTime? ReviewedAt { get; set; }

        [MaxLength(1000)]
        public string? ReviewRemarks { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public List<ApplicationDocument> Documents { get; set; } = new();
    }
}
