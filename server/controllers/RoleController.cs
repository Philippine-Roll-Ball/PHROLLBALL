using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;

namespace server.controllers
{
    [ApiController]
    [Authorize(Roles = "Admin")]
    [Route("api/[controller]")]
    public class RoleController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<RoleController> _logger;

        public RoleController(AppDbContext context, ILogger<RoleController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpPut("assign")]
        public async Task<IActionResult> AssignRole([FromBody] RoleAssignmentRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Uid) || string.IsNullOrWhiteSpace(request.Role))
            {
                return BadRequest(new { Error = "Both Uid and Role are required." });
            }

            var canonicalRole = request.Role.Trim().ToLowerInvariant() switch
            {
                "admin" => "Admin",
                "coach" => "Coach",
                "player" => "Player",
                _ => null
            };

            if (canonicalRole == null)
            {
                return BadRequest(new { Error = "Invalid role. Allowed roles are Admin, Coach, and Player." });
            }

            try
            {
                var user = await _context.Users.FirstOrDefaultAsync(u => u.UserID == request.Uid);

                if (user == null)
                {
                    return NotFound(new { Error = $"User with UID {request.Uid} not found in the database" });
                }

                user.Role = canonicalRole;
                await _context.SaveChangesAsync();

                return Ok(new { Message = $"Success The user {request.Uid} has been granted the {canonicalRole} role" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to assign role to user {Uid}.", request.Uid);
                return StatusCode(500, new { Error = "Failed to assign role" });
            }
        }
    }

    public class RoleAssignmentRequest
    {
        public string? Uid { get; set; }
        public string? Role { get; set; }
    }
}
