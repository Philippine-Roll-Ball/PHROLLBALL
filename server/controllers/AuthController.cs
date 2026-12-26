using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.Services;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace server.controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly AuthenticationService _authService;
        private readonly IFirebaseTokenVerifier _tokenVerifier;
        private readonly ILogger<AuthController> _logger;

        public AuthController(
            AppDbContext context,
            AuthenticationService authService,
            IFirebaseTokenVerifier tokenVerifier,
            ILogger<AuthController> logger)
        {
            _context = context;
            _authService = authService;
            _tokenVerifier = tokenVerifier;
            _logger = logger;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequestDto request)
        {
            if (string.IsNullOrWhiteSpace(request.FirebaseUserToken))
            {
                return BadRequest(new { message = "Firebase ID token is required." });
            }

            try
            {
                var decodedToken = await _tokenVerifier.VerifyIdTokenAsync(request.FirebaseUserToken);
                var verifiedEmail = decodedToken.Email?.Trim();

                if (string.IsNullOrWhiteSpace(verifiedEmail))
                {
                    return Unauthorized(new { message = "User not found" });
                }

                var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == verifiedEmail);

                if (user == null)
                {
                    return Unauthorized(new { message = "User not found" });
                }

                var jwtToken = _authService.IssueJwt(
                    user.UserID,
                    user.Email,
                    user.Role,
                    user.OrganizationID);

                return Ok(new { message = "Login successful", token = jwtToken });
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Firebase token verification failed during login.");
                return Unauthorized(new { message = "Invalid token" });
            }
        }
    }

    public class LoginRequestDto
    {
        [Required]
        [JsonPropertyName("firebaseUserToken")]
        public string? FirebaseUserToken { get; set; }
    }
}
