using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;
using System.Text.Json;

namespace server.DTOs
{
    public class OrganizationApplicationDetailsDto
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(30)]
        public string? Acronym { get; set; }

        [Required]
        [MaxLength(250)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [MaxLength(100)]
        public string ContactEmail { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string ContactPhone { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? Description { get; set; }

        [MaxLength(500)]
        public string? LogoUrl { get; set; }
    }

    public class RepresentativeDetailsDto
    {
        [Required]
        [MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string MiddleName { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string LastName { get; set; } = string.Empty;

        [MaxLength(5)]
        public string? Suffix { get; set; }

        [Required]
        [MaxLength(11)]
        public string ContactNumber { get; set; } = string.Empty;

        [Required]
        public DateTime BirthDate { get; set; }

        [Required]
        [MaxLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [MaxLength(6)]
        public string Sex { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string EducationalAttainment { get; set; } = string.Empty;

        [Required]
        [MaxLength(15)]
        public string Nationality { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string Occupation { get; set; } = string.Empty;

        public List<string?>? OtherSports { get; set; }
    }

    public class OrganizationApplicationPayloadDto
    {
        [Required]
        public OrganizationApplicationDetailsDto Organization { get; set; } = new();

        [Required]
        public RepresentativeDetailsDto Representative { get; set; } = new();
    }

    public class PlayerApplicationPayloadDto
    {
        [Required]
        [MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string MiddleName { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string LastName { get; set; } = string.Empty;

        [MaxLength(5)]
        public string? Suffix { get; set; }

        [Required]
        [MaxLength(11)]
        public string ContactNumber { get; set; } = string.Empty;

        [Required]
        public DateTime BirthDate { get; set; }

        [Required]
        [MaxLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [MaxLength(6)]
        public string Sex { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string EducationalAttainment { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? ProfileImageUrl { get; set; }

        [Required]
        [MaxLength(15)]
        public string Nationality { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string Occupation { get; set; } = string.Empty;

        public List<string?>? OtherSports { get; set; }

        public int? OrganizationID { get; set; }
    }

    public class CreateApplicationDto
    {
        [Required]
        [MaxLength(20)]
        public string Type { get; set; } = string.Empty;

        [Required]
        public JsonElement Payload { get; set; }

        public bool Submit { get; set; }
    }

    public class UpdateApplicationPayloadDto
    {
        [Required]
        public JsonElement Payload { get; set; }
    }

    public class ReviewApplicationDto
    {
        [Required]
        [MaxLength(20)]
        public string Decision { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? Remarks { get; set; }
    }

    public class ApplicationDocumentDto
    {
        public int DocumentID { get; set; }
        public string DocumentType { get; set; } = string.Empty;
        public string OriginalFileName { get; set; } = string.Empty;
        public string ContentType { get; set; } = string.Empty;
        public long ByteSize { get; set; }
        public DateTime UploadedAt { get; set; }
    }

    public class ApplicationSummaryDto
    {
        public int ApplicationID { get; set; }
        public string Type { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string ApplicantEmail { get; set; } = string.Empty;
        public int? OrganizationID { get; set; }
        public DateTime? SubmittedAt { get; set; }
        public string? ReviewedBy { get; set; }
        public DateTime? ReviewedAt { get; set; }
        public string? ReviewRemarks { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public int DocumentCount { get; set; }
    }

    public class ApplicationDetailDto : ApplicationSummaryDto
    {
        public string ApplicantUserID { get; set; } = string.Empty;
        public JsonElement Payload { get; set; }
        public List<ApplicationDocumentDto> Documents { get; set; } = new();
    }

    public class UploadApplicationDocumentDto
    {
        public IFormFile? File { get; set; }

        [MaxLength(50)]
        public string? DocumentType { get; set; }
    }

    public class PagedResultDto<T>
    {
        public List<T> Items { get; set; } = new();
        public int Total { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
    }
}
