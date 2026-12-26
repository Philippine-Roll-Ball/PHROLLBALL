using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class UserRegistrationTests
{
    private const string ValidToken = "valid-firebase-token";
    private const string VerifiedUid = "verified-firebase-uid";
    private const string VerifiedEmail = "Player@Example.com";

    private sealed class FakeTokenVerifier : IFirebaseTokenVerifier
    {
        public Task<VerifiedFirebaseUser> VerifyIdTokenAsync(
            string idToken,
            CancellationToken cancellationToken = default)
        {
            if (idToken != ValidToken)
            {
                throw new InvalidOperationException("Invalid token");
            }

            return Task.FromResult(new VerifiedFirebaseUser(VerifiedUid, VerifiedEmail));
        }
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static server.UserController CreateController(AppDbContext context, string? bearerToken = ValidToken)
    {
        var controller = new server.UserController(
            context,
            new FakeTokenVerifier(),
            NullLogger<server.UserController>.Instance);

        var httpContext = new DefaultHttpContext();
        if (bearerToken is not null)
        {
            httpContext.Request.Headers.Authorization = $"Bearer {bearerToken}";
        }

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = httpContext
        };

        return controller;
    }

    private static RegisterUserDto ValidRequest(string role = "Player")
    {
        return new RegisterUserDto
        {
            ContactNumber = "09123456789",
            FirstName = "Juan",
            MiddleName = "Dela",
            LastName = "Cruz",
            BirthDate = new DateTime(2000, 1, 1),
            Address = "Manila",
            Sex = "Male",
            EducationalAttainment = "College",
            Nationality = "Filipino",
            Occupation = "Student",
            Role = role
        };
    }

    [Fact]
    public async Task Register_UsesVerifiedTokenIdentity_AndCanonicalRole()
    {
        await using var context = CreateContext();
        var controller = CreateController(context);

        var result = await controller.Register(ValidRequest("player"));

        Assert.IsType<OkObjectResult>(result);

        var user = await context.Users.SingleAsync();
        Assert.IsType<Player>(user);
        Assert.Equal(VerifiedUid, user.UserID);
        Assert.Equal(VerifiedEmail, user.Email);
        Assert.Equal("Player", user.Role);
    }

    [Fact]
    public async Task Register_RejectsMissingBearerToken()
    {
        await using var context = CreateContext();
        var controller = CreateController(context, bearerToken: null);

        var result = await controller.Register(ValidRequest());

        Assert.IsType<UnauthorizedObjectResult>(result);
        Assert.Empty(context.Users);
    }

    [Fact]
    public async Task Register_RejectsInvalidRole()
    {
        await using var context = CreateContext();
        var controller = CreateController(context);

        var result = await controller.Register(ValidRequest("Admin"));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(context.Users);
    }

    [Fact]
    public async Task Register_RejectsDuplicateVerifiedIdentity()
    {
        await using var context = CreateContext();
        var firstController = CreateController(context);
        var firstResult = await firstController.Register(ValidRequest());
        Assert.IsType<OkObjectResult>(firstResult);

        var secondController = CreateController(context);
        var secondResult = await secondController.Register(ValidRequest("Coach"));

        Assert.IsType<ConflictObjectResult>(secondResult);
        Assert.Single(context.Users);
    }
}
