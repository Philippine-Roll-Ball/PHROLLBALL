using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using server.Data;
using server.DTOs;
using server.Models;
using server.Services;

namespace server.controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class QrController : ControllerBase
    {
        private const int MaxBatchSize = 500;
        private const int MinTokenLength = 16;
        private const int MaxTokenLength = 256;

        private readonly AppDbContext _context;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<QrController> _logger;

        public QrController(
            AppDbContext context,
            ICurrentUserService currentUser,
            ILogger<QrController> logger)
        {
            _context = context;
            _currentUser = currentUser;
            _logger = logger;
        }

        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        [HttpPost("register-bulk")]
        public async Task<IActionResult> QrRegisterBulk([FromBody] QrBulkRegisterRequestDto request)
        {
            if (request.Items == null || request.Items.Count == 0)
            {
                return BadRequest(new { message = "No QR codes provided to register." });
            }

            if (request.Items.Count > MaxBatchSize)
            {
                return BadRequest(new { message = $"Batch too large. Max {MaxBatchSize} items per request." });
            }

            var results = new List<QrBulkResultItemDto>();
            var normalizedItems = request.Items
                .Select(item => new
                {
                    Item = item,
                    Data = item.Data?.Trim() ?? string.Empty,
                    Token = item.SecurityToken?.Trim() ?? string.Empty
                })
                .ToList();

            var duplicatesInBatch = normalizedItems
                .Where(item => item.Data.Length > 0)
                .GroupBy(item => item.Data, StringComparer.OrdinalIgnoreCase)
                .Where(group => group.Count() > 1)
                .Select(group => group.Key)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            var incomingData = normalizedItems
                .Where(item => item.Data.Length > 0)
                .Select(item => item.Data)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            var incomingTokens = normalizedItems
                .Where(item => item.Token.Length > 0)
                .Select(item => item.Token)
                .Distinct(StringComparer.Ordinal)
                .ToList();

            var existingData = (await _context.Qrcodes
                .AsNoTracking()
                .Where(q => q.Data != null && incomingData.Contains(q.Data))
                .Select(q => q.Data!)
                .ToListAsync())
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var existingTokens = (await _context.Qrcodes
                .AsNoTracking()
                .Where(q => q.SecurityToken != null && incomingTokens.Contains(q.SecurityToken))
                .Select(q => q.SecurityToken!)
                .ToListAsync())
                .ToHashSet(StringComparer.Ordinal);

            var toInsert = new List<QrCode>();
            var now = DateTime.UtcNow;

            foreach (var normalized in normalizedItems)
            {
                var item = normalized.Item;
                var data = normalized.Data;

                if (data.Length > 0 && duplicatesInBatch.Contains(data))
                {
                    results.Add(new QrBulkResultItemDto
                    {
                        Data = data,
                        Success = false,
                        Message = "Duplicate entry within this batch"
                    });
                    continue;
                }

                if (data.Length > 0 && existingData.Contains(data))
                {
                    results.Add(new QrBulkResultItemDto
                    {
                        Data = data,
                        Success = false,
                        Message = "QR code data already exists"
                    });
                    continue;
                }

                if (normalized.Token.Length > 0 && existingTokens.Contains(normalized.Token))
                {
                    results.Add(new QrBulkResultItemDto
                    {
                        Data = data,
                        Success = false,
                        Message = "QR code token already exists"
                    });
                    continue;
                }

                var identifierValidation = ValidateIdentifiers(item.EntityType, item.Data, item.SecurityToken);
                if (identifierValidation.Error != null)
                {
                    results.Add(new QrBulkResultItemDto
                    {
                        Data = data,
                        Success = false,
                        Message = identifierValidation.Error,
                        Errors = identifierValidation.Errors
                    });
                    continue;
                }

                var contentValidation = QrContentSchema.Validate(identifierValidation.EntityType, item.Content);
                if (!contentValidation.IsValid)
                {
                    results.Add(new QrBulkResultItemDto
                    {
                        Data = data,
                        Success = false,
                        Message = contentValidation.Error ?? "Invalid QR content.",
                        Errors = contentValidation.Errors
                    });
                    continue;
                }

                toInsert.Add(new QrCode
                {
                    SecurityToken = identifierValidation.Token,
                    EntityType = identifierValidation.EntityType,
                    Data = identifierValidation.Data,
                    CreatedByEmail = GetCreatedByEmail(item.CreatedByEmail),
                    ContentJson = contentValidation.CanonicalJson,
                    ContentVersion = QrContentSchema.CurrentVersion,
                    CreatedAt = now,
                    UpdatedAt = now
                });

                results.Add(new QrBulkResultItemDto
                {
                    Data = identifierValidation.Data!,
                    Success = true,
                    Message = "Registered"
                });
            }

            if (toInsert.Count > 0)
            {
                var strategy = _context.Database.CreateExecutionStrategy();
                try
                {
                    await strategy.ExecuteAsync(async () =>
                    {
                        IDbContextTransaction? transaction = null;
                        if (_context.Database.IsRelational())
                        {
                            transaction = await _context.Database.BeginTransactionAsync();
                        }

                        try
                        {
                            await _context.Qrcodes.AddRangeAsync(toInsert);
                            await _context.SaveChangesAsync();
                            if (transaction != null)
                            {
                                await transaction.CommitAsync();
                            }
                        }
                        catch
                        {
                            if (transaction != null)
                            {
                                await transaction.RollbackAsync();
                            }

                            throw;
                        }
                        finally
                        {
                            if (transaction != null)
                            {
                                await transaction.DisposeAsync();
                            }
                        }
                    });
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Bulk QR registration failed.");
                    return StatusCode(500, new { message = "Failed to register QR codes due to a server error." });
                }
            }

            var successCount = results.Count(r => r.Success);
            var failCount = results.Count - successCount;

            return Ok(new
            {
                message = $"{successCount} registered, {failCount} failed.",
                results
            });
        }

        [Authorize(Roles = RoleNames.SuperAdminAuthorize)]
        [HttpPost("register")]
        public async Task<IActionResult> QrRegister([FromBody] QrRegisterRequestDto qrCodeRequest)
        {
            try
            {
                var identifierValidation = ValidateIdentifiers(
                    qrCodeRequest.EntityType,
                    qrCodeRequest.Data,
                    qrCodeRequest.SecurityToken);
                if (identifierValidation.Error != null)
                {
                    return BadRequest(new
                    {
                        message = identifierValidation.Error,
                        errors = identifierValidation.Errors
                    });
                }

                var contentValidation = QrContentSchema.Validate(
                    identifierValidation.EntityType,
                    qrCodeRequest.Content);
                if (!contentValidation.IsValid)
                {
                    return BadRequest(new
                    {
                        message = contentValidation.Error ?? "Invalid QR content.",
                        errors = contentValidation.Errors
                    });
                }

                var existingData = await _context.Qrcodes.AnyAsync(d => d.Data == identifierValidation.Data);
                if (existingData)
                {
                    return BadRequest(new { message = "Failed to register: QR code data already exists." });
                }

                var existingToken = await _context.Qrcodes.AnyAsync(d => d.SecurityToken == identifierValidation.Token);
                if (existingToken)
                {
                    return BadRequest(new { message = "Failed to register: QR code token already exists." });
                }

                var now = DateTime.UtcNow;
                var qrCodeRecord = new QrCode
                {
                    SecurityToken = identifierValidation.Token,
                    EntityType = identifierValidation.EntityType,
                    Data = identifierValidation.Data,
                    CreatedByEmail = GetCreatedByEmail(qrCodeRequest.CreatedByEmail),
                    ContentJson = contentValidation.CanonicalJson,
                    ContentVersion = QrContentSchema.CurrentVersion,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await _context.Qrcodes.AddAsync(qrCodeRecord);
                await _context.SaveChangesAsync();

                return Ok(new
                {
                    message = "QR Successfully Registered!",
                    entityType = qrCodeRecord.EntityType,
                    data = qrCodeRecord.Data,
                    contentVersion = qrCodeRecord.ContentVersion
                });
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "QR registration conflicted with an existing record.");
                return BadRequest(new { message = "Failed to register: QR code data or token already exists." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "QR registration failed.");
                return StatusCode(500, new { message = "Failed to register QR code due to a server error." });
            }
        }

        [HttpGet("verify")]
        [AllowAnonymous]
        public async Task<IActionResult> Verify(
            [FromQuery] string? entityType,
            [FromQuery] string? data,
            [FromQuery] string? token)
        {
            var trimmedData = data?.Trim() ?? string.Empty;
            var trimmedToken = token?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(entityType) || trimmedData.Length == 0 || trimmedToken.Length == 0)
            {
                return BadRequest(new { valid = false, message = "Missing verification parameters." });
            }

            var normalizedType = QrEntityTypes.Normalize(entityType);
            if (normalizedType == null)
            {
                return BadRequest(new { valid = false, message = "Invalid QR code or verification data mismatch." });
            }

            try
            {
                var qrRecord = await _context.Qrcodes.AsNoTracking()
                    .FirstOrDefaultAsync(d => d.Data == trimmedData && d.SecurityToken == trimmedToken);

                if (qrRecord == null
                    || !string.Equals(QrEntityTypes.Normalize(qrRecord.EntityType), normalizedType, StringComparison.Ordinal))
                {
                    return BadRequest(new { valid = false, message = "Invalid QR code or verification data mismatch." });
                }

                var content = QrContentSchema.TryParseStoredContent(normalizedType, qrRecord.ContentJson);
                var hasContent = content != null;

                return Ok(new QrVerifyResponseDto
                {
                    Valid = true,
                    Message = hasContent
                        ? "QR code is valid."
                        : "QR code is valid. No content details were registered for this code.",
                    Record = new QrVerifyRecordDto
                    {
                        EntityType = normalizedType,
                        Data = qrRecord.Data ?? trimmedData,
                        CreatedAt = qrRecord.CreatedAt == default ? null : qrRecord.CreatedAt,
                        ContentVersion = hasContent ? qrRecord.ContentVersion : 0,
                        Content = content
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "QR verification failed for record {Data}.", trimmedData);
                return StatusCode(500, new { message = "Internal Server Error" });
            }
        }

        private (string? Error, Dictionary<string, string>? Errors, string? EntityType, string? Data, string? Token)
            ValidateIdentifiers(string? entityType, string? data, string? token)
        {
            var normalizedType = QrEntityTypes.Normalize(entityType);
            if (normalizedType == null)
            {
                return (
                    "Unknown entity type. Supported entity types are document, certificate, member, player, coach, team, and event.",
                    null,
                    null,
                    null,
                    null);
            }

            var trimmedData = data?.Trim() ?? string.Empty;
            if (trimmedData.Length == 0)
            {
                return ("Record ID (data) is required.", null, null, null, null);
            }

            if (trimmedData.Length > 200)
            {
                return ("Record ID (data) must be 200 characters or fewer.", null, null, null, null);
            }

            var trimmedToken = token?.Trim() ?? string.Empty;
            if (trimmedToken.Length == 0)
            {
                return ("Security token is required.", null, null, null, null);
            }

            if (trimmedToken.Length < MinTokenLength || trimmedToken.Length > MaxTokenLength)
            {
                return (
                    $"Security token must be between {MinTokenLength} and {MaxTokenLength} characters.",
                    null,
                    null,
                    null,
                    null);
            }

            return (null, null, normalizedType, trimmedData, trimmedToken);
        }

        private string GetCreatedByEmail(string? requestedEmail)
        {
            if (!string.IsNullOrWhiteSpace(_currentUser.Email))
            {
                return _currentUser.Email.Trim();
            }

            return ContentHelpers.CleanOptional(requestedEmail) ?? "system";
        }
    }
}
