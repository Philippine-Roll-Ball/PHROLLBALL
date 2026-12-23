using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs;
using server.Models;

namespace server.Controllers
{
    [ApiController]
    [Route("api/public")]
    public class PublicController : ControllerBase
    {
        private readonly AppDbContext _context;

        public PublicController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet("organizations")]
        [AllowAnonymous]
        public async Task<IActionResult> GetApprovedOrganizations(CancellationToken cancellationToken = default)
        {
            var organizations = await _context.Organizations
                .AsNoTracking()
                .Where(o => o.Status == OrganizationStatuses.Approved)
                .OrderBy(o => o.Name)
                .Select(o => new PublicOrganizationDto
                {
                    OrganizationID = o.OrganizationID,
                    Name = o.Name,
                    Acronym = o.Acronym,
                    Address = o.Address,
                    ContactEmail = o.ContactEmail,
                    ContactPhone = o.ContactPhone,
                    Description = o.Description,
                    LogoUrl = o.LogoUrl
                })
                .ToListAsync(cancellationToken);

            return Ok(organizations);
        }
    }
}
