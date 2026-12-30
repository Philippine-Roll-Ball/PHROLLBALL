using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.RateLimiting;
using FirebaseAdmin;
using Google;
using Google.Apis.Auth.OAuth2;
using Google.Cloud.Firestore;
using Google.Cloud.Storage.V1;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using server.Data;
using server.Services;

var builder = WebApplication.CreateBuilder(args);

static string RequireSetting(IConfiguration configuration, string key)
{
    var value = configuration[key];
    if (string.IsNullOrWhiteSpace(value))
    {
        throw new InvalidOperationException(
            $"Missing required configuration setting '{key}'. " +
            "Configure it through environment variables, user secrets, or a secret manager.");
    }

    return value;
}

var connectionString = RequireSetting(builder.Configuration, "ConnectionStrings:DefaultConnection");
var jwtKey = RequireSetting(builder.Configuration, "Jwt:Key");
var jwtIssuer = RequireSetting(builder.Configuration, "Jwt:Issuer");
var jwtAudience = RequireSetting(builder.Configuration, "Jwt:Audience");
var firebaseAdminKey = RequireSetting(builder.Configuration, "Firebase:AdminKeyPath");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        connectionString,
        sqlServerOptions =>
        {
            sqlServerOptions.EnableRetryOnFailure(
                maxRetryCount: 5,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorNumbersToAdd: null);
            sqlServerOptions.CommandTimeout(60);
        }));

// Rate Limiter
builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("HealthCheckLimit", opt =>
    {
        opt.PermitLimit = 5;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueLimit = 0;
    });
    options.AddPolicy("PublicWriteLimit", httpContext =>
    {
        var partitionKey = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
    });
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});

GoogleCredential credential = firebaseAdminKey.TrimStart().StartsWith("{")
    ? GoogleCredential.FromJson(firebaseAdminKey)
    : GoogleCredential.FromFile(firebaseAdminKey);

if (FirebaseApp.DefaultInstance == null)
{
    var firebaseApp = FirebaseApp.Create(new AppOptions
    {
        Credential = credential
    });

    builder.Services.AddSingleton(firebaseApp);
}
else
{
    builder.Services.AddSingleton(FirebaseApp.DefaultInstance);
}

var firebaseProjectId = builder.Configuration["Firebase:ProjectId"];
if (string.IsNullOrWhiteSpace(firebaseProjectId) &&
    credential.UnderlyingCredential is ServiceAccountCredential serviceAccountCredential)
{
    firebaseProjectId = serviceAccountCredential.ProjectId;
}

if (string.IsNullOrWhiteSpace(firebaseProjectId))
{
    throw new InvalidOperationException(
        "Missing Firebase project ID. Configure 'Firebase:ProjectId' through environment variables, user secrets, or a secret manager.");
}

builder.Services.AddSingleton<FirestoreDb>(provider =>
{
    var firestoreBuilder = new FirestoreDbBuilder
    {
        ProjectId = firebaseProjectId,
        Credential = credential
    };
    return firestoreBuilder.Build();
});

builder.Services.AddSingleton<StorageClient>(provider => StorageClient.Create(credential));

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<AuthenticationService>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<ContentLookupService>();
builder.Services.AddScoped<PublicStatisticsService>();
builder.Services.AddScoped<IApplicantIdentityResolver, ApplicantIdentityResolver>();
builder.Services.AddScoped<ApplicationPayloadService>();
builder.Services.AddSingleton<IApplicationDocumentStorage, GoogleCloudApplicationDocumentStorage>();
builder.Services.AddSingleton<IGalleryImageStorage, AzureBlobGalleryImageStorage>();
builder.Services.AddScoped<IPlayerNumberGenerator, SqlServerPlayerNumberGenerator>();
builder.Services.AddSingleton<IFirebaseTokenVerifier, FirebaseTokenVerifier>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = $"https://securetoken.google.com/{firebaseProjectId}";
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),

            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,

            ValidateAudience = true,
            ValidAudience = jwtAudience,

            ValidateLifetime = true,
            RoleClaimType = ClaimTypes.Role
        };
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddCors(options =>
{
    options.AddPolicy("PrbfPolicy", policy =>
    {
        policy.WithOrigins(
                "http://localhost:8080",
                "http://localhost:5173",
                "https://phrollball.vercel.app",
                "https://philippinerollballassociation.com")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddControllers();

var app = builder.Build();

app.UseSwagger();y
app.UseSwaggerUI();

app.UseCors("PrbfPolicy");

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapGet("/health", (HttpRequest request, IConfiguration configuration) =>
{
    var secret = configuration["PING_SECRET"];
    var header = request.Headers["X-Ping-Secret"].FirstOrDefault();

    if (string.IsNullOrWhiteSpace(secret) || string.IsNullOrEmpty(header))
    {
        return Results.Unauthorized();
    }

    var headerBytes = Encoding.UTF8.GetBytes(header);
    var secretBytes = Encoding.UTF8.GetBytes(secret);
    if (headerBytes.Length != secretBytes.Length ||
        !CryptographicOperations.FixedTimeEquals(headerBytes, secretBytes))
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new { status = "Healthy", timestamp = DateTime.UtcNow });
}).RequireRateLimiting("HealthCheckLimit");

app.Run();

public partial class Program { }
