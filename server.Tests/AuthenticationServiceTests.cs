using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using server.Services;
using Xunit;

namespace server.Tests;

public class AuthenticationServiceTests
{
    [Fact]
    public void IssueJwt_IncludesExpectedIdentityAndRoleClaims()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = new string('k', 64),
                ["Jwt:Issuer"] = "PRBA-Test-Issuer",
                ["Jwt:Audience"] = "PRBA-Test-Audience"
            })
            .Build();

        var service = new AuthenticationService(configuration);

        var token = service.IssueJwt("uid-123", "admin@example.com", "Admin");
        var parsed = new JwtSecurityTokenHandler().ReadJwtToken(token);

        Assert.Equal("uid-123", parsed.Subject);
        Assert.Equal("PRBA-Test-Issuer", parsed.Issuer);
        Assert.Contains(parsed.Audiences, audience => audience == "PRBA-Test-Audience");
        Assert.Contains(
            parsed.Claims,
            claim => (claim.Type == ClaimTypes.Role || claim.Type == "role") && claim.Value == "Admin");
        Assert.True(parsed.ValidTo > DateTime.UtcNow);
    }
}
