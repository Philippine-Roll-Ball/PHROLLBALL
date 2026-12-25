using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using server.Services;
using Xunit;

namespace server.Tests;

public class AuthenticationServiceTests
{
    private static AuthenticationService CreateService()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = new string('k', 64),
                ["Jwt:Issuer"] = "PRBA-Test-Issuer",
                ["Jwt:Audience"] = "PRBA-Test-Audience"
            })
            .Build();

        return new AuthenticationService(configuration);
    }

    [Fact]
    public void IssueJwt_CanonicalizesLegacyAdminRole()
    {
        var service = CreateService();

        var token = service.IssueJwt("uid-123", "admin@example.com", "Admin");
        var parsed = new JwtSecurityTokenHandler().ReadJwtToken(token);

        Assert.Equal("uid-123", parsed.Subject);
        Assert.Equal("PRBA-Test-Issuer", parsed.Issuer);
        Assert.Contains(parsed.Audiences, audience => audience == "PRBA-Test-Audience");
        Assert.Contains(
            parsed.Claims,
            claim => (claim.Type == ClaimTypes.Role || claim.Type == "role") && claim.Value == "SuperAdmin");
        Assert.DoesNotContain(parsed.Claims, claim => claim.Value == "Admin");
        Assert.True(parsed.ValidTo > DateTime.UtcNow);
    }

    [Fact]
    public void IssueJwt_IncludesCanonicalRoleAndOrganizationClaim()
    {
        var service = CreateService();

        var token = service.IssueJwt("uid-org", "org@example.com", "OrganizationAdmin", 42);
        var parsed = new JwtSecurityTokenHandler().ReadJwtToken(token);

        Assert.Contains(
            parsed.Claims,
            claim => (claim.Type == ClaimTypes.Role || claim.Type == "role") && claim.Value == "OrganizationAdmin");
        Assert.Contains(parsed.Claims, claim => claim.Type == "organizationId" && claim.Value == "42");
    }

    [Theory]
    [InlineData("SuperAdmin", "SuperAdmin")]
    [InlineData("admin", "SuperAdmin")]
    [InlineData("OrganizationAdmin", "OrganizationAdmin")]
    [InlineData("organization_admin", "OrganizationAdmin")]
    [InlineData("Coach", "Coach")]
    [InlineData("Player", "Player")]
    [InlineData("invalid", "invalid")]
    public void Canonicalize_MapsKnownRoleAliases(string input, string expected)
    {
        Assert.Equal(expected, RoleNames.Canonicalize(input) ?? input);
    }
}
