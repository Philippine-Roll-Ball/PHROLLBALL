using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using server.Controllers;
using server.Data;
using server.Models;
using server.Services;

namespace server.Tests;

internal sealed class FakeCurrentUserService : ICurrentUserService
{
    public bool IsAuthenticated { get; set; } = true;
    public string? UserId { get; set; }
    public string? Email { get; set; }
    public string? Role { get; set; }
    public bool IsSuperAdmin { get; set; }
    public bool IsOrganizationAdmin { get; set; }
    public bool IsCoach { get; set; }
    public bool IsPlayer { get; set; }

    public static FakeCurrentUserService ForRole(string role, string? userId = null, string? email = null)
    {
        return new FakeCurrentUserService
        {
            Role = role,
            UserId = userId,
            Email = email,
            IsSuperAdmin = RoleNames.IsSuperAdmin(role),
            IsOrganizationAdmin = RoleNames.IsOrganizationAdmin(role),
            IsCoach = RoleNames.IsCoach(role),
            IsPlayer = RoleNames.IsPlayer(role)
        };
    }
}

internal sealed class FakeApplicantIdentityResolver : IApplicantIdentityResolver
{
    public ApplicantIdentity? Identity { get; set; }

    public Task<ApplicantIdentity?> ResolveAsync(
        HttpRequest request,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(Identity);
    }
}

internal sealed class FakeApplicationDocumentStorage : IApplicationDocumentStorage
{
    public Dictionary<string, (byte[] Content, string ContentType)> Objects { get; } = new();

    public Task UploadAsync(
        string objectPath,
        Stream content,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        using var memory = new MemoryStream();
        content.CopyTo(memory);
        Objects[objectPath] = (memory.ToArray(), contentType);
        return Task.CompletedTask;
    }

    public Task<Stream> DownloadAsync(string objectPath, CancellationToken cancellationToken = default)
    {
        if (!Objects.TryGetValue(objectPath, out var stored))
        {
            throw new FileNotFoundException("Object not found", objectPath);
        }

        return Task.FromResult<Stream>(new MemoryStream(stored.Content, writable: false));
    }

    public Task DeleteAsync(string objectPath, CancellationToken cancellationToken = default)
    {
        Objects.Remove(objectPath);
        return Task.CompletedTask;
    }
}

internal sealed class FakePlayerNumberGenerator : IPlayerNumberGenerator
{
    private int _next;

    public Task<string> GenerateAsync(CancellationToken cancellationToken = default)
    {
        _next++;
        return Task.FromResult($"PRBA-P-2026-{_next:D6}");
    }
}

internal static class TestSupport
{
    public static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    public static T WithHttpContext<T>(T controller) where T : ControllerBase
    {
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext()
        };
        return controller;
    }

    public static JsonElement Json(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    public static IFormFile File(
        string fileName,
        string contentType,
        byte[] content)
    {
        return new FormFile(
            new MemoryStream(content),
            0,
            content.Length,
            "file",
            fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };
    }

    public static byte[] PdfBytes(string body = "PRBA application")
    {
        return Encoding.ASCII.GetBytes($"%PDF-1.4\n{body}\n%%EOF");
    }

    public static byte[] PngBytes()
    {
        return new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01 };
    }

    public static byte[] JpegBytes()
    {
        return new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
    }

    public static T FillRequiredUserFields<T>(T user, string userId, string email, string role)
        where T : User
    {
        user.UserID = userId;
        user.Email = email;
        user.Role = role;
        user.ContactNumber = "09123456789";
        user.FirstName = "Juan";
        user.MiddleName = "Dela";
        user.LastName = "Cruz";
        user.BirthDate = new DateTime(2000, 1, 1);
        user.Address = "Manila";
        user.Sex = "Male";
        user.EducationalAttainment = "College";
        user.Nationality = "Filipino";
        user.Occupation = "Student";
        user.DateRegistered = new DateTime(2026, 1, 1);
        return user;
    }

    public static Player CreatePlayer(
        string userId,
        string email,
        int? organizationId = null,
        int? teamId = null,
        string? playerNumber = null,
        string firstName = "Juan",
        string lastName = "Cruz")
    {
        var player = FillRequiredUserFields(new Player(), userId, email, RoleNames.Player);
        player.FirstName = firstName;
        player.LastName = lastName;
        player.OrganizationID = organizationId;
        player.TeamID = teamId;
        player.PlayerNumber = playerNumber;
        player.MembershipStatus = "Active";
        return player;
    }

    public static Coach CreateCoach(string userId, string email, int? teamId = null, int? organizationId = null)
    {
        var coach = FillRequiredUserFields(new Coach(), userId, email, RoleNames.Coach);
        coach.TeamID = teamId;
        coach.OrganizationID = organizationId;
        return coach;
    }

    public static OrganizationAdmin CreateOrganizationAdmin(
        string userId,
        string email,
        int? organizationId = null)
    {
        var admin = FillRequiredUserFields(new OrganizationAdmin(), userId, email, RoleNames.OrganizationAdmin);
        admin.OrganizationID = organizationId;
        return admin;
    }

    public static SuperAdmin CreateSuperAdmin(string userId, string email)
    {
        return FillRequiredUserFields(new SuperAdmin(), userId, email, RoleNames.SuperAdmin);
    }

    public static Organization CreateOrganization(
        string name,
        string status = OrganizationStatuses.Approved,
        string? acronym = null)
    {
        return new Organization
        {
            Name = name,
            Acronym = acronym,
            Address = "Manila",
            ContactEmail = "org@example.com",
            ContactPhone = "09123456789",
            Status = status,
            CreatedAt = new DateTime(2026, 1, 1),
            UpdatedAt = new DateTime(2026, 1, 1)
        };
    }

    public static Team CreateTeam(string name, int? organizationId = null)
    {
        return new Team
        {
            TeamName = name,
            DateCreated = new DateTime(2026, 1, 1),
            OrganizationID = organizationId
        };
    }

    public static string OrganizationPayloadJson(string name = "Manila Rollers")
    {
        return JsonSerializer.Serialize(new
        {
            organization = new
            {
                name,
                acronym = "MR",
                address = "Manila",
                contactEmail = "contact@rollers.example",
                contactPhone = "09123456789",
                description = "Community club",
                logoUrl = "https://example.com/logo.png"
            },
            representative = new
            {
                firstName = "Maria",
                middleName = "Santos",
                lastName = "Reyes",
                suffix = (string?)null,
                contactNumber = "09987654321",
                birthDate = "1990-05-10T00:00:00Z",
                address = "Makati",
                sex = "Female",
                educationalAttainment = "College",
                nationality = "Filipino",
                occupation = "Manager",
                otherSports = new[] { "Basketball" }
            }
        });
    }

    public static string PlayerPayloadJson(int? organizationId = null, string emailSafeName = "Player")
    {
        return JsonSerializer.Serialize(new
        {
            firstName = "Juan",
            middleName = "Dela",
            lastName = "Cruz",
            suffix = (string?)null,
            contactNumber = "09123456789",
            birthDate = "2000-01-01T00:00:00Z",
            address = "Manila",
            sex = "Male",
            educationalAttainment = "College",
            profileImageUrl = (string?)null,
            nationality = "Filipino",
            occupation = "Student",
            otherSports = new[] { "Roll Ball" },
            organizationID = organizationId
        });
    }

    public static (OrganizationController Controller, FakeCurrentUserService CurrentUser) CreateOrganizationController(
        AppDbContext context,
        FakeCurrentUserService? currentUser = null)
    {
        var user = currentUser ?? FakeCurrentUserService.ForRole(RoleNames.SuperAdmin, "super-1", "super@example.com");
        var controller = WithHttpContext(new OrganizationController(
            context,
            user,
            NullLogger<OrganizationController>.Instance));
        return (controller, user);
    }

    public static PublicController CreatePublicController(AppDbContext context)
    {
        return WithHttpContext(new PublicController(context));
    }

    public static PlayerController CreatePlayerController(
        AppDbContext context,
        FakeCurrentUserService currentUser)
    {
        return WithHttpContext(new PlayerController(
            context,
            currentUser,
            NullLogger<PlayerController>.Instance));
    }

    public static (
        ApplicationController Controller,
        FakeApplicantIdentityResolver IdentityResolver,
        FakeApplicationDocumentStorage Storage,
        FakePlayerNumberGenerator NumberGenerator,
        FakeCurrentUserService CurrentUser) CreateApplicationController(
        AppDbContext context,
        ApplicantIdentity? identity = null,
        FakeCurrentUserService? currentUser = null,
        FakeApplicationDocumentStorage? storage = null,
        FakePlayerNumberGenerator? numberGenerator = null)
    {
        var resolver = new FakeApplicantIdentityResolver { Identity = identity };
        storage ??= new FakeApplicationDocumentStorage();
        numberGenerator ??= new FakePlayerNumberGenerator();
        var user = currentUser ?? FakeCurrentUserService.ForRole(RoleNames.Player, "super-1", "super@example.com");
        var controller = WithHttpContext(new ApplicationController(
            context,
            resolver,
            user,
            new ApplicationPayloadService(),
            storage,
            numberGenerator,
            NullLogger<ApplicationController>.Instance));
        return (controller, resolver, storage, numberGenerator, user);
    }
}
