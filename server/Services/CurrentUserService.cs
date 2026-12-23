using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace server.Services
{
    public interface ICurrentUserService
    {
        bool IsAuthenticated { get; }
        string? UserId { get; }
        string? Email { get; }
        string? Role { get; }
        bool IsSuperAdmin { get; }
        bool IsOrganizationAdmin { get; }
        bool IsCoach { get; }
        bool IsPlayer { get; }
    }

    public sealed class CurrentUserService : ICurrentUserService
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public CurrentUserService(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        private ClaimsPrincipal? User => _httpContextAccessor.HttpContext?.User;

        public bool IsAuthenticated => User?.Identity?.IsAuthenticated == true;

        public string? UserId =>
            GetClaimValue(User, ClaimTypes.NameIdentifier)
            ?? GetClaimValue(User, JwtRegisteredClaimNames.Sub)
            ?? GetClaimValue(User, "sub");

        public string? Email =>
            GetClaimValue(User, ClaimTypes.Email)
            ?? GetClaimValue(User, JwtRegisteredClaimNames.Email)
            ?? GetClaimValue(User, "email");

        public string? Role
        {
            get
            {
                var rawRole =
                    GetClaimValue(User, ClaimTypes.Role)
                    ?? GetClaimValue(User, "role")
                    ?? GetClaimValue(User, "http://schemas.microsoft.com/ws/2008/06/identity/claims/role");

                return RoleNames.Canonicalize(rawRole) ?? rawRole;
            }
        }

        public bool IsSuperAdmin => RoleNames.IsSuperAdmin(Role);
        public bool IsOrganizationAdmin => RoleNames.IsOrganizationAdmin(Role);
        public bool IsCoach => RoleNames.IsCoach(Role);
        public bool IsPlayer => RoleNames.IsPlayer(Role);

        private static string? GetClaimValue(ClaimsPrincipal? principal, string claimType)
        {
            var value = principal?.FindFirst(claimType)?.Value;
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}
