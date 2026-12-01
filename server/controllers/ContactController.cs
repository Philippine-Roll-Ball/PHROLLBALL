using System.Net.Mail;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

namespace server.Controllers
{
    [ApiController]
    [Route("api/contact")]
    public class ContactController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ContentLookupService _lookup;
        private readonly ILogger<ContactController> _logger;

        public ContactController(
            AppDbContext context,
            ContentLookupService lookup,
            ILogger<ContactController> logger)
        {
            _context = context;
            _lookup = lookup;
            _logger = logger;
        }

        [HttpPost("inquiries")]
        [AllowAnonymous]
        [EnableRateLimiting("PublicWriteLimit")]
        public async Task<IActionResult> SubmitInquiry(
            [FromBody] ContactInquiryRequestDto request,
            CancellationToken cancellationToken = default)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(request.Website))
                {
                    return BadRequest(new { message = "Submission rejected." });
                }

                var name = request.Name?.Trim() ?? string.Empty;
                var email = request.Email?.Trim() ?? string.Empty;
                var phone = ContentHelpers.CleanOptional(request.Phone);
                var subject = request.Subject?.Trim() ?? string.Empty;
                var message = request.Message?.Trim() ?? string.Empty;

                if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(email)
                    || string.IsNullOrWhiteSpace(subject) || string.IsNullOrWhiteSpace(message))
                {
                    return BadRequest(new { message = "Name, email, subject, and message are required." });
                }

                if (name.Length > 100 || email.Length > 100 || subject.Length > 150 || message.Length > 4000)
                {
                    return BadRequest(new { message = "One or more fields exceed the allowed length." });
                }

                if (phone != null && phone.Length > 20)
                {
                    return BadRequest(new { message = "Phone number must be 20 characters or fewer." });
                }

                if (!IsValidEmail(email))
                {
                    return BadRequest(new { message = "Please enter a valid email address." });
                }

                var defaultStatus = await _lookup.GetDefaultOptionAsync(
                    ContentOptionScopes.InquiryStatus,
                    "new",
                    cancellationToken);
                var now = DateTime.UtcNow;
                var inquiry = new ContactInquiry
                {
                    Name = name,
                    Email = email,
                    Phone = phone,
                    Subject = subject,
                    Message = message,
                    StatusOptionID = defaultStatus?.OptionID,
                    StatusOption = defaultStatus,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.ContactInquiries.AddAsync(inquiry, cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);

                return StatusCode(201, new
                {
                    message = "Thank you! Your inquiry has been submitted and the PRBA team will get back to you.",
                    inquiryID = inquiry.InquiryID
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to submit contact inquiry.");
                return StatusCode(500, new { message = "Unable to submit your inquiry right now. Please try again later." });
            }
        }

        private static bool IsValidEmail(string email)
        {
            try
            {
                var parsed = new MailAddress(email);
                return string.Equals(parsed.Address, email, StringComparison.OrdinalIgnoreCase)
                    && parsed.Host.Contains('.');
            }
            catch
            {
                return false;
            }
        }
    }
}
