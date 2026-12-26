using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using server.controllers;
using server.DTOs;
using server.Models;
using server.Services;
using Xunit;

namespace server.Tests;

public class QrContentTests
{
    private static JsonElement Content(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static JsonElement? NullableContent(string json) => Content(json);

    private static string Token(string seed) => (seed + new string('0', 32))[..32];

    [Fact]
    public void QrContentSchema_ValidatesDocumentFieldsAndNormalizes()
    {
        var valid = QrContentSchema.Validate(
            "document",
            NullableContent("""{"recipient":"  Juan Dela Cruz  ","date":"2026-12-20","subject":"  Certificate of Participation  "}"""));

        Assert.True(valid.IsValid);
        Assert.NotNull(valid.Content);
        Assert.Equal("Juan Dela Cruz", valid.Content!["recipient"]);
        Assert.Equal("2026-12-20", valid.Content["date"]);
        Assert.Equal("Certificate of Participation", valid.Content["subject"]);
        Assert.NotNull(valid.CanonicalJson);

        var missingRecipient = QrContentSchema.Validate(
            "document",
            NullableContent("""{"date":"2026-12-20","subject":"Certificate"}"""));
        Assert.False(missingRecipient.IsValid);
        Assert.True(missingRecipient.Errors.ContainsKey("recipient"));

        var invalidDate = QrContentSchema.Validate(
            "document",
            NullableContent("""{"recipient":"Juan","date":"2026-02-30","subject":"Certificate"}"""));
        Assert.False(invalidDate.IsValid);
        Assert.True(invalidDate.Errors.ContainsKey("date"));

        var unknownField = QrContentSchema.Validate(
            "document",
            NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate","extra":"nope"}"""));
        Assert.False(unknownField.IsValid);
        Assert.True(unknownField.Errors.ContainsKey("extra"));

        var whitespace = QrContentSchema.Validate(
            "document",
            NullableContent("""{"recipient":"   ","date":"2026-12-20","subject":"Certificate"}"""));
        Assert.False(whitespace.IsValid);
        Assert.True(whitespace.Errors.ContainsKey("recipient"));

        var tooLong = QrContentSchema.Validate(
            "document",
            NullableContent(JsonSerializer.Serialize(new
            {
                recipient = "Juan",
                date = "2026-12-20",
                subject = new string('x', 301)
            })));
        Assert.False(tooLong.IsValid);
        Assert.True(tooLong.Errors.ContainsKey("subject"));

        var unknownType = QrContentSchema.Validate("not-a-type", NullableContent("{}"));
        Assert.False(unknownType.IsValid);
    }

    [Fact]
    public void QrContentSchema_SupportsOtherEntityTypesAndSelectOptions()
    {
        var member = QrContentSchema.Validate(
            "member",
            NullableContent("""{"fullName":"Maria Santos","membershipStatus":"active"}"""));
        Assert.True(member.IsValid);
        Assert.Equal("Active", member.Content!["membershipStatus"]);
        Assert.Equal(2, member.Content.Count);

        var invalidStatus = QrContentSchema.Validate(
            "member",
            NullableContent("""{"fullName":"Maria Santos","membershipStatus":"Unknown"}"""));
        Assert.False(invalidStatus.IsValid);
        Assert.True(invalidStatus.Errors.ContainsKey("membershipStatus"));

        var eventContent = QrContentSchema.Validate(
            "event",
            NullableContent("""{"eventName":"PRBA National Games","date":"2026-10-23","location":"Coron, Palawan"}"""));
        Assert.True(eventContent.IsValid);
        Assert.Equal("Coron, Palawan", eventContent.Content!["location"]);

        var certificate = QrContentSchema.Validate(
            "certificate",
            NullableContent("""{"recipient":"Maria Santos","dateIssued":"2026-06-27","subject":"Participant"}"""));
        Assert.True(certificate.IsValid);
        Assert.Equal("2026-06-27", certificate.Content!["dateIssued"]);
    }

    [Fact]
    public async Task QrController_RegisterAndVerify_ReturnsRecipientDateSubjectWithoutSecrets()
    {
        await using var context = TestSupport.CreateContext();
        var controller = TestSupport.CreateQrController(context);
        var token = Token("abc123");

        var registerResult = await controller.QrRegister(new QrRegisterRequestDto
        {
            EntityType = "Document",
            Data = "DOC-2026-0001",
            SecurityToken = token,
            CreatedByEmail = "admin@example.com",
            Content = NullableContent("""
                {"recipient":"Juan Dela Cruz","date":"2026-12-20","subject":"Certificate of Participation — PRBA National Games 2026"}
                """)
        });

        Assert.IsType<OkObjectResult>(registerResult);
        var stored = await context.Qrcodes.SingleAsync();
        Assert.Equal("document", stored.EntityType);
        Assert.Equal("DOC-2026-0001", stored.Data);
        Assert.Equal(1, stored.ContentVersion);
        Assert.NotNull(stored.ContentJson);
        Assert.Contains("Juan Dela Cruz", stored.ContentJson);
        Assert.Equal("super@example.com", stored.CreatedByEmail);
        Assert.NotEqual(default, stored.CreatedAt);

        var verifyResult = await controller.Verify("DOCUMENT", "DOC-2026-0001", token);
        var ok = Assert.IsType<OkObjectResult>(verifyResult);
        var response = Assert.IsType<QrVerifyResponseDto>(ok.Value);
        Assert.True(response.Valid);
        Assert.Equal("QR code is valid.", response.Message);
        Assert.NotNull(response.Record);
        Assert.Equal("document", response.Record!.EntityType);
        Assert.Equal("DOC-2026-0001", response.Record.Data);
        Assert.Equal(1, response.Record.ContentVersion);
        Assert.Equal("Juan Dela Cruz", response.Record.Content!["recipient"]);
        Assert.Equal("2026-12-20", response.Record.Content["date"]);
        Assert.Equal("Certificate of Participation — PRBA National Games 2026", response.Record.Content["subject"]);

        var json = JsonSerializer.Serialize(response, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.DoesNotContain("securityToken", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("createdByEmail", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("admin@example.com", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task QrController_Register_RejectsInvalidContentAndDuplicates()
    {
        await using var context = TestSupport.CreateContext();
        var controller = TestSupport.CreateQrController(context);
        var token = Token("dup123");

        var missingContent = await controller.QrRegister(new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0002",
            SecurityToken = token
        });
        Assert.IsType<BadRequestObjectResult>(missingContent);
        Assert.Empty(await context.Qrcodes.ToListAsync());

        var invalidDate = await controller.QrRegister(new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0002",
            SecurityToken = token,
            Content = NullableContent("""{"recipient":"Juan","date":"2026-02-30","subject":"Certificate"}""")
        });
        Assert.IsType<BadRequestObjectResult>(invalidDate);
        Assert.Empty(await context.Qrcodes.ToListAsync());

        var shortToken = await controller.QrRegister(new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0002",
            SecurityToken = "short",
            Content = NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate"}""")
        });
        Assert.IsType<BadRequestObjectResult>(shortToken);

        var valid = new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0002",
            SecurityToken = token,
            Content = NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate"}""")
        };
        Assert.IsType<OkObjectResult>(await controller.QrRegister(valid));

        var duplicateData = new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0002",
            SecurityToken = Token("other"),
            Content = NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate"}""")
        };
        Assert.IsType<BadRequestObjectResult>(await controller.QrRegister(duplicateData));
        Assert.Single(await context.Qrcodes.ToListAsync());
    }

    [Fact]
    public async Task QrController_Bulk_MixedBatch_InsertsOnlyValidItems()
    {
        await using var context = TestSupport.CreateContext();
        var controller = TestSupport.CreateQrController(context);

        var result = await controller.QrRegisterBulk(new QrBulkRegisterRequestDto
        {
            Items = new List<QrBulkItemRequestDto>
            {
                new()
                {
                    EntityType = "document",
                    Data = "DOC-2026-0010",
                    SecurityToken = Token("bulk1"),
                    Content = NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate"}""")
                },
                new()
                {
                    EntityType = "document",
                    Data = "DOC-2026-0011",
                    SecurityToken = Token("bulk2")
                },
                new()
                {
                    EntityType = "certificate",
                    Data = "CERT-2026-0001",
                    SecurityToken = Token("bulk3"),
                    Content = NullableContent("""{"recipient":"Maria","dateIssued":"2026-06-27","subject":"Participant"}""")
                },
                new()
                {
                    EntityType = "certificate",
                    Data = "CERT-2026-0002",
                    SecurityToken = Token("bulk4"),
                    Content = NullableContent("""{"recipient":"Ana","dateIssued":"2026-06-27","subject":"Participant"}""")
                },
                new()
                {
                    EntityType = "certificate",
                    Data = "CERT-2026-0002",
                    SecurityToken = Token("bulk5"),
                    Content = NullableContent("""{"recipient":"Pedro","dateIssued":"2026-06-27","subject":"Participant"}""")
                }
            }
        });

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = TestSupport.Json(JsonSerializer.Serialize(
            ok.Value,
            new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        var results = json.GetProperty("results");
        Assert.Equal(5, results.GetArrayLength());
        Assert.Equal(2, results.EnumerateArray().Count(item => item.GetProperty("success").GetBoolean()));
        Assert.Equal(3, results.EnumerateArray().Count(item => !item.GetProperty("success").GetBoolean()));
        Assert.Contains(
            results.EnumerateArray(),
            item => item.GetProperty("data").GetString() == "DOC-2026-0011"
                && item.GetProperty("errors").TryGetProperty("recipient", out _));

        var rows = await context.Qrcodes.OrderBy(q => q.Data).ToListAsync();
        Assert.Equal(2, rows.Count);
        Assert.Equal(new[] { "CERT-2026-0001", "DOC-2026-0010" }, rows.Select(r => r.Data).ToArray());
        Assert.All(rows, row => Assert.Equal(1, row.ContentVersion));
    }

    [Fact]
    public async Task QrController_Verify_RejectsMismatchesAndHandlesLegacyAndMalformedRows()
    {
        await using var context = TestSupport.CreateContext();
        var controller = TestSupport.CreateQrController(context);
        var token = Token("verify1");

        await controller.QrRegister(new QrRegisterRequestDto
        {
            EntityType = "document",
            Data = "DOC-2026-0020",
            SecurityToken = token,
            Content = NullableContent("""{"recipient":"Juan","date":"2026-12-20","subject":"Certificate"}""")
        });

        var wrongToken = await controller.Verify("document", "DOC-2026-0020", Token("wrong"));
        var wrongTokenBad = Assert.IsType<BadRequestObjectResult>(wrongToken);
        Assert.Equal(
            "Invalid QR code or verification data mismatch.",
            TestSupport.Json(JsonSerializer.Serialize(wrongTokenBad.Value, new JsonSerializerOptions(JsonSerializerDefaults.Web)))
                .GetProperty("message").GetString());

        Assert.IsType<BadRequestObjectResult>(await controller.Verify("member", "DOC-2026-0020", token));
        Assert.IsType<BadRequestObjectResult>(await controller.Verify("document", "DOC-2026-9999", token));
        Assert.IsType<BadRequestObjectResult>(await controller.Verify("", "DOC-2026-0020", token));

        context.Qrcodes.AddRange(
            new QrCode
            {
                SecurityToken = Token("legacy"),
                EntityType = "member",
                Data = "MEM-LEGACY-0001",
                CreatedByEmail = "legacy@example.com",
                ContentJson = null,
                ContentVersion = 0,
                CreatedAt = new DateTime(2026, 6, 1)
            },
            new QrCode
            {
                SecurityToken = Token("broken"),
                EntityType = "document",
                Data = "DOC-BROKEN-0001",
                CreatedByEmail = "legacy@example.com",
                ContentJson = "{not valid json",
                ContentVersion = 1,
                CreatedAt = new DateTime(2026, 6, 1)
            });
        await context.SaveChangesAsync();

        var legacy = await controller.Verify("member", "MEM-LEGACY-0001", Token("legacy"));
        var legacyResponse = Assert.IsType<QrVerifyResponseDto>(Assert.IsType<OkObjectResult>(legacy).Value);
        Assert.True(legacyResponse.Valid);
        Assert.Null(legacyResponse.Record!.Content);
        Assert.Equal(0, legacyResponse.Record.ContentVersion);
        Assert.Contains("No content details", legacyResponse.Message);

        var broken = await controller.Verify("document", "DOC-BROKEN-0001", Token("broken"));
        var brokenResponse = Assert.IsType<QrVerifyResponseDto>(Assert.IsType<OkObjectResult>(broken).Value);
        Assert.True(brokenResponse.Valid);
        Assert.Null(brokenResponse.Record!.Content);
    }

    [Fact]
    public void QrEndpoints_HaveExpectedAuthorization()
    {
        foreach (var actionName in new[] { nameof(QrController.QrRegister), nameof(QrController.QrRegisterBulk) })
        {
            var method = typeof(QrController).GetMethod(actionName);
            Assert.NotNull(method);
            var authorize = method!.GetCustomAttribute<AuthorizeAttribute>();
            Assert.NotNull(authorize);
            Assert.Equal(RoleNames.SuperAdminAuthorize, authorize!.Roles);
        }

        var verify = typeof(QrController).GetMethod(nameof(QrController.Verify));
        Assert.NotNull(verify);
        Assert.NotNull(verify!.GetCustomAttribute<AllowAnonymousAttribute>());
        Assert.Null(verify.GetCustomAttribute<AuthorizeAttribute>());
    }
}
