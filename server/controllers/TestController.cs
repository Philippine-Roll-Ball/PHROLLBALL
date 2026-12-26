using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace server.Controllers
{
    [ApiController]
    [Authorize(Roles = "SuperAdmin,Admin")]
    [Route("api/[controller]")]
    public class TestController : ControllerBase
    {
        [HttpGet]
        public IActionResult GetTestJson()
        {
            return Ok(new { Message = "Test endpoint is available." });
        }
    }
}
