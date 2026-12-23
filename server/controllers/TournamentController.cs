using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;

namespace server.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TournamentController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly ILogger<TournamentController> _logger;

        public TournamentController(AppDbContext context, ILogger<TournamentController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet("all")]
        public async Task<IActionResult> GetTournaments()
        {
            try
            {
                var result = await _context.Tournaments.AsNoTracking().ToListAsync();
                return Ok(new { result });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to load tournaments.");
                return StatusCode(500, new { Error = "An error occurred while loading tournaments." });
            }
        }

        [Authorize(Roles = "SuperAdmin,Admin")]
        [HttpPost("create")]
        public async Task<IActionResult> CreateTournament([FromBody] CreateTournamentDto request)
        {
            try
            {
                var tournamentName = request.TournamentName.Trim();
                var tournamentType = request.TournamentType.Trim();

                if (string.IsNullOrWhiteSpace(tournamentName) || string.IsNullOrWhiteSpace(tournamentType))
                {
                    return BadRequest(new { Message = "TournamentName and TournamentType are required." });
                }

                var existing = await _context.Tournaments
                    .AnyAsync(t => t.TournamentName == tournamentName);

                if (existing)
                {
                    return BadRequest(new { Message = "A Tournament has already been created with that name." });
                }

                var tournament = new Tournament
                {
                    TournamentName = tournamentName,
                    TournamentType = tournamentType,
                    Duration = request.Duration,
                    Location = request.Location?.Trim(),
                    DateCreated = DateTime.UtcNow
                };

                await _context.Tournaments.AddAsync(tournament);
                await _context.SaveChangesAsync();

                return Ok(new { Message = "Tournament Successfully Created" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to create tournament.");
                return StatusCode(500, new { Error = "An error occurred while creating the tournament." });
            }
        }

        [Authorize(Roles = "SuperAdmin,Admin")]
        [HttpPatch("update/{id}")]
        public async Task<IActionResult> UpdateTournament(int id, [FromBody] UpdateTournamentDto request)
        {
            try
            {
                var existing = await _context.Tournaments.FindAsync(id);
                if (existing == null)
                {
                    return NotFound(new { Error = $"Tournament with Id {id} is not found." });
                }

                var tournamentName = request.TournamentName.Trim();
                var tournamentType = request.TournamentType.Trim();

                if (string.IsNullOrWhiteSpace(tournamentName) || string.IsNullOrWhiteSpace(tournamentType))
                {
                    return BadRequest(new { Message = "TournamentName and TournamentType are required." });
                }

                existing.TournamentName = tournamentName;
                existing.Location = request.Location?.Trim();
                existing.Duration = request.Duration;
                existing.TournamentType = tournamentType;

                await _context.SaveChangesAsync();
                return Ok(new { Message = "Tournament Updated Successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to update tournament {Id}.", id);
                return StatusCode(500, new { Error = "An error occurred while updating the tournament." });
            }
        }

        [Authorize(Roles = "SuperAdmin,Admin")]
        [HttpDelete("delete/{id}")]
        public async Task<IActionResult> DeleteTournament(int id)
        {
            try
            {
                var existing = await _context.Tournaments.FindAsync(id);
                if (existing == null)
                {
                    return NotFound(new { Error = "Tournament is not found." });
                }

                _context.Tournaments.Remove(existing);
                await _context.SaveChangesAsync();
                return Ok(new { Message = "Tournament Deleted Successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to delete tournament {Id}.", id);
                return StatusCode(500, new { Error = "An error occurred while deleting the tournament." });
            }
        }
    }
}
