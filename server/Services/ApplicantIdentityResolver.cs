using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using server.Data;

namespace server.Services
{
    public sealed record ApplicantIdentity(string FirebaseUid, string Email, string? UserId);

    public interface IApplicantIdentityResolver
    {
        Task<ApplicantIdentity?> ResolveAsync(HttpRequest request, CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Resolves applicant identity from either a PRBA JWT (existing accounts) or a
    /// verified Firebase ID token (applicants before a PRBA account exists).
    /// </summary>
    public sealed class ApplicantIdentityResolver : IApplicantIdentityResolver
    {
        private readonly IConfiguration _configuration;
        private readonly IFirebaseTokenVerifier _firebaseTokenVerifier;
        private readonly AppDbContext _context;

        public ApplicantIdentityResolver(
            IConfiguration configuration,
            IFirebaseTokenVerifier firebaseTokenVerifier,
            AppDbContext context)
        {
            _configuration = configuration;
            _firebaseTokenVerifier = firebaseTokenVerifier;
            _context = context;
        }

        public async Task<ApplicantIdentity?> ResolveAsync(
            HttpRequest request,
            CancellationToken cancellationToken = default)
        {
            var token = GetBearerToken(request);
            if (string.IsNullOrWhiteSpace(token))
            {
                return null;
            }

            var localPrincipal = TryValidateLocalJwt(token);
            if (localPrincipal != null)
            {
                var uid =
                    GetClaim(localPrincipal, ClaimTypes.NameIdentifier)
                    ?? GetClaim(localPrincipal, JwtRegisteredClaimNames.Sub)
                    ?? GetClaim(localPrincipal, "sub");

                if (string.IsNullOrWhiteSpace(uid))
                {
                    return null;
                }

                var tokenEmail =
                    GetClaim(localPrincipal, ClaimTypes.Email)
                    ?? GetClaim(localPrincipal, JwtRegisteredClaimNames.Email)
                    ?? GetClaim(localPrincipal, "email");

                var user = await _context.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(u => u.UserID == uid, cancellationToken);

                if (user == null && !string.IsNullOrWhiteSpace(tokenEmail))
                {
                    var normalizedEmail = tokenEmail.ToLowerInvariant();
                    user = await _context.Users
                        .AsNoTracking()
                        .FirstOrDefaultAsync(
                            u => u.Email != null && u.Email.ToLower() == normalizedEmail,
                            cancellationToken);
                }

                if (user == null || string.IsNullOrWhiteSpace(user.Email))
                {
                    return null;
                }

                var userId = user.UserID ?? uid;
                return new ApplicantIdentity(userId, user.Email.Trim(), userId);
            }

            try
            {
                var verified = await _firebaseTokenVerifier.VerifyIdTokenAsync(token, cancellationToken);
                var email = verified.Email?.Trim();
                if (string.IsNullOrWhiteSpace(verified.Uid) || string.IsNullOrWhiteSpace(email))
                {
                    return null;
                }

                var normalizedEmail = email.ToLowerInvariant();
                var existingUser = await _context.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        u => u.UserID == verified.Uid
                            || (u.Email != null && u.Email.ToLower() == normalizedEmail),
                        cancellationToken);

                return new ApplicantIdentity(verified.Uid, email, existingUser?.UserID);
            }
            catch
            {
                return null;
            }
        }

        private ClaimsPrincipal? TryValidateLocalJwt(string token)
        {
            var key = _configuration["Jwt:Key"];
            var issuer = _configuration["Jwt:Issuer"];
            var audience = _configuration["Jwt:Audience"];
            if (string.IsNullOrWhiteSpace(key) || string.IsNullOrWhiteSpace(issuer) || string.IsNullOrWhiteSpace(audience))
            {
                return null;
            }

            try
            {
                var handler = new JwtSecurityTokenHandler();
                if (!handler.CanReadToken(token))
                {
                    return null;
                }

                var parameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                    ValidateIssuer = true,
                    ValidIssuer = issuer,
                    ValidateAudience = true,
                    ValidAudience = audience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    RoleClaimType = ClaimTypes.Role,
                    NameClaimType = ClaimTypes.NameIdentifier
                };

                return handler.ValidateToken(token, parameters, out _);
            }
            catch
            {
                return null;
            }
        }

        private static string? GetClaim(ClaimsPrincipal principal, string claimType)
        {
            var value = principal.FindFirst(claimType)?.Value;
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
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
}
