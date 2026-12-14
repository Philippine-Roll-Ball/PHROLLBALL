using System.ComponentModel.DataAnnotations;

namespace server.DTOs
{
    public class NewsRequestDto
    {
        [Required]
        [MaxLength(128)]
        public string Headline { get; set; } = string.Empty;

        [Required]
        [MaxLength(9999)]
        public string Body { get; set; } = string.Empty;
    }
}
