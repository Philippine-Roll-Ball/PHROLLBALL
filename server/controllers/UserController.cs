using Mapster;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

namespace server;

[ApiController]
[Route("api/[controller]")]
public class UserController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IFirebaseTokenVerifier _tokenVerifier;
    private readonly ILogger<UserController> _logger;

    public UserController(
        AppDbContext context,
        IFirebaseTokenVerifier tokenVerifier,
        ILogger<UserController> logger)
    {
        _context = context;
        _tokenVerifier = tokenVerifier;
        _logger = logger;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterUserDto userRequest)
    {
        var idToken = GetBearerToken(Request);
        if (string.IsNullOrWhiteSpace(idToken))
        {
            return Unauthorized(new { Message = "A Firebase ID token is required." });
        }

        VerifiedFirebaseUser verifiedUser;
        try
        {
            verifiedUser = await _tokenVerifier.VerifyIdTokenAsync(idToken);
        }
        catch (Exception)
        {
            return Unauthorized(new { Message = "Invalid or expired Firebase ID token." });
        }

        var verifiedEmail = verifiedUser.Email?.Trim();
        if (string.IsNullOrWhiteSpace(verifiedEmail))
        {
            return BadRequest(new { Message = "The Firebase account must have an email address." });
        }

        var requestedRole = userRequest.Role?.Trim().ToLowerInvariant();
        User? user = requestedRole switch
        {
            "player" => new Player(),
            "coach" => new Coach(),
            _ => null
        };

        if (user == null)
        {
            return BadRequest(new { Message = "Invalid role. Only Player or Coach can self-register." });
        }

        try
        {
            var emailLower = verifiedEmail.ToLowerInvariant();
            var alreadyExists = await _context.Users.AnyAsync(u =>
                u.UserID == verifiedUser.Uid ||
                (u.Email != null && u.Email.ToLower() == emailLower));

            if (alreadyExists)
            {
                return Conflict(new { Message = "An account with this Firebase user or email already exists." });
            }

            userRequest.Adapt(user);

            // The verified Firebase token is the source of truth for identity.
            user.UserID = verifiedUser.Uid;
            user.Email = verifiedEmail;
            user.Role = requestedRole == "player" ? "Player" : "Coach";
            user.DateRegistered = DateTime.UtcNow;

            await _context.Users.AddAsync(user);
            await _context.SaveChangesAsync();

            return Ok(new { Message = "Registered Successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to register user for Firebase UID {Uid}.", verifiedUser.Uid);
            return StatusCode(500, new { Message = "An error occurred while registering the player." });
        }
    }

    private static string? GetBearerToken(HttpRequest request)
    {
        var authorization = request.Headers.Authorization.FirstOrDefault();
        const string prefix = "Bearer ";

        if (string.IsNullOrWhiteSpace(authorization) ||
            !authorization.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var token = authorization[prefix.Length..].Trim();
        return token.Length == 0 ? null : token;
    }
}
