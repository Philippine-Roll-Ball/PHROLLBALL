using System.Globalization;
using System.Text.Json;

namespace server.Services
{
    public static class QrEntityTypes
    {
        public const string Document = "document";
        public const string Certificate = "certificate";
        public const string Member = "member";
        public const string Player = "player";
        public const string Coach = "coach";
        public const string Team = "team";
        public const string Event = "event";

        public static readonly string[] All =
        {
            Document,
            Certificate,
            Member,
            Player,
            Coach,
            Team,
            Event
        };

        public static string? Normalize(string? entityType)
        {
            if (string.IsNullOrWhiteSpace(entityType))
            {
                return null;
            }

            var normalized = entityType.Trim().ToLowerInvariant();
            return All.Contains(normalized) ? normalized : null;
        }

        public static string GetLabel(string? entityType)
        {
            return Normalize(entityType) switch
            {
                Document => "Document",
                Certificate => "Certificate",
                Member => "Member",
                Player => "Player",
                Coach => "Coach",
                Team => "Team",
                Event => "Event",
                _ => entityType ?? "Unknown"
            };
        }
    }

    public sealed record QrContentFieldDefinition(
        string Key,
        string Label,
        string Type,
        bool Required,
        int MaxLength,
        string[]? Options = null);

    public sealed record QrEntityTypeDefinition(
        string Id,
        string Label,
        IReadOnlyList<QrContentFieldDefinition> Fields);

    public sealed class QrContentValidationResult
    {
        public bool IsValid { get; init; }
        public string? Error { get; init; }
        public Dictionary<string, string> Errors { get; init; } = new();
        public string? CanonicalJson { get; init; }
        public Dictionary<string, string>? Content { get; init; }

        public static QrContentValidationResult Invalid(string error, Dictionary<string, string>? errors = null)
        {
            return new QrContentValidationResult
            {
                IsValid = false,
                Error = error,
                Errors = errors ?? new Dictionary<string, string>()
            };
        }

        public static QrContentValidationResult Valid(string json, Dictionary<string, string> content)
        {
            return new QrContentValidationResult
            {
                IsValid = true,
                CanonicalJson = json,
                Content = content
            };
        }
    }

    /// <summary>
    /// Server-side source of truth for QR verification content. Field keys,
    /// ordering, validation, labels, and select options must stay aligned with
    /// the SRS §5.2 table and the client-side schema module.
    /// </summary>
    public static class QrContentSchema
    {
        public const int CurrentVersion = 1;

        private static readonly string[] MembershipStatuses = { "Active", "Inactive", "Expired" };

        public static readonly IReadOnlyDictionary<string, QrEntityTypeDefinition> Definitions =
            new Dictionary<string, QrEntityTypeDefinition>(StringComparer.OrdinalIgnoreCase)
            {
                [QrEntityTypes.Document] = new(
                    QrEntityTypes.Document,
                    "Document",
                    new[]
                    {
                        new QrContentFieldDefinition("recipient", "Recipient", "text", true, 200),
                        new QrContentFieldDefinition("date", "Date", "date", true, 10),
                        new QrContentFieldDefinition("subject", "Subject", "text", true, 300)
                    }),
                [QrEntityTypes.Certificate] = new(
                    QrEntityTypes.Certificate,
                    "Certificate",
                    new[]
                    {
                        new QrContentFieldDefinition("recipient", "Recipient / Awardee", "text", true, 200),
                        new QrContentFieldDefinition("dateIssued", "Date Issued", "date", true, 10),
                        new QrContentFieldDefinition("subject", "Subject / Title", "text", true, 300)
                    }),
                [QrEntityTypes.Member] = new(
                    QrEntityTypes.Member,
                    "Member",
                    new[]
                    {
                        new QrContentFieldDefinition("fullName", "Full Name", "text", true, 200),
                        new QrContentFieldDefinition("membershipStatus", "Membership Status", "select", true, 20, MembershipStatuses),
                        new QrContentFieldDefinition("organization", "Organization / Team", "text", false, 200),
                        new QrContentFieldDefinition("validUntil", "Valid Until", "date", false, 10)
                    }),
                [QrEntityTypes.Player] = new(
                    QrEntityTypes.Player,
                    "Player",
                    new[]
                    {
                        new QrContentFieldDefinition("fullName", "Full Name", "text", true, 200),
                        new QrContentFieldDefinition("membershipStatus", "Membership Status", "select", true, 20, MembershipStatuses),
                        new QrContentFieldDefinition("organization", "Organization / Team", "text", false, 200),
                        new QrContentFieldDefinition("validUntil", "Valid Until", "date", false, 10)
                    }),
                [QrEntityTypes.Coach] = new(
                    QrEntityTypes.Coach,
                    "Coach",
                    new[]
                    {
                        new QrContentFieldDefinition("fullName", "Full Name", "text", true, 200),
                        new QrContentFieldDefinition("organization", "Organization / Team", "text", false, 200),
                        new QrContentFieldDefinition("role", "Role / Title", "text", false, 200)
                    }),
                [QrEntityTypes.Team] = new(
                    QrEntityTypes.Team,
                    "Team",
                    new[]
                    {
                        new QrContentFieldDefinition("teamName", "Team Name", "text", true, 200),
                        new QrContentFieldDefinition("organization", "Organization", "text", true, 200),
                        new QrContentFieldDefinition("coach", "Coach", "text", false, 200),
                        new QrContentFieldDefinition("division", "Division / Season", "text", false, 200)
                    }),
                [QrEntityTypes.Event] = new(
                    QrEntityTypes.Event,
                    "Event",
                    new[]
                    {
                        new QrContentFieldDefinition("eventName", "Event Name", "text", true, 200),
                        new QrContentFieldDefinition("date", "Date", "date", true, 10),
                        new QrContentFieldDefinition("endDate", "End Date", "date", false, 10),
                        new QrContentFieldDefinition("location", "Location", "text", true, 200)
                    })
            };

        public static QrEntityTypeDefinition? GetDefinition(string? entityType)
        {
            var normalized = QrEntityTypes.Normalize(entityType);
            return normalized != null && Definitions.TryGetValue(normalized, out var definition)
                ? definition
                : null;
        }

        public static QrContentValidationResult Validate(string? entityType, JsonElement? content)
        {
            var definition = GetDefinition(entityType);
            if (definition == null)
            {
                return QrContentValidationResult.Invalid(
                    "Unknown entity type. Supported entity types are document, certificate, member, player, coach, team, and event.");
            }

            if (!content.HasValue || content.Value.ValueKind != JsonValueKind.Object)
            {
                var requiredErrors = new Dictionary<string, string>();
                foreach (var field in definition.Fields.Where(f => f.Required))
                {
                    requiredErrors[field.Key] = $"{field.Label} is required.";
                }

                return QrContentValidationResult.Invalid("Content details are required.", requiredErrors);
            }

            var errors = new Dictionary<string, string>();
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var fieldsByKey = definition.Fields.ToDictionary(f => f.Key, StringComparer.OrdinalIgnoreCase);

            foreach (var property in content.Value.EnumerateObject())
            {
                if (!fieldsByKey.TryGetValue(property.Name, out var field))
                {
                    errors[property.Name] = $"Unknown content field '{property.Name}'.";
                    continue;
                }

                if (property.Value.ValueKind != JsonValueKind.String)
                {
                    errors[field.Key] = $"{field.Label} must be a text value.";
                    continue;
                }

                var rawValue = property.Value.GetString() ?? string.Empty;
                if (rawValue.Any(char.IsControl))
                {
                    errors[field.Key] = $"{field.Label} contains invalid control characters.";
                    continue;
                }

                var trimmed = rawValue.Trim();
                if (trimmed.Length == 0)
                {
                    if (field.Required)
                    {
                        errors[field.Key] = $"{field.Label} is required.";
                    }

                    continue;
                }

                if (trimmed.Length > field.MaxLength)
                {
                    errors[field.Key] = $"{field.Label} must be {field.MaxLength} characters or fewer.";
                    continue;
                }

                switch (field.Type)
                {
                    case "date":
                        if (!DateOnly.TryParseExact(
                                trimmed,
                                "yyyy-MM-dd",
                                CultureInfo.InvariantCulture,
                                DateTimeStyles.None,
                                out var parsedDate))
                        {
                            errors[field.Key] = $"{field.Label} must be a valid date in YYYY-MM-DD format.";
                            continue;
                        }

                        values[field.Key] = parsedDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                        break;
                    case "select":
                        var matchedOption = field.Options?.FirstOrDefault(option =>
                            string.Equals(option, trimmed, StringComparison.OrdinalIgnoreCase));
                        if (matchedOption == null)
                        {
                            errors[field.Key] = $"{field.Label} must be one of: {string.Join(", ", field.Options ?? Array.Empty<string>())}.";
                            continue;
                        }

                        values[field.Key] = matchedOption;
                        break;
                    default:
                        values[field.Key] = trimmed;
                        break;
                }
            }

            foreach (var field in definition.Fields)
            {
                if (field.Required && !values.ContainsKey(field.Key) && !errors.ContainsKey(field.Key))
                {
                    errors[field.Key] = $"{field.Label} is required.";
                }
            }

            if (errors.Count > 0)
            {
                var orderedErrors = new Dictionary<string, string>();
                foreach (var field in definition.Fields)
                {
                    if (errors.TryGetValue(field.Key, out var fieldError))
                    {
                        orderedErrors[field.Key] = fieldError;
                    }
                }

                foreach (var pair in errors)
                {
                    if (!orderedErrors.ContainsKey(pair.Key))
                    {
                        orderedErrors[pair.Key] = pair.Value;
                    }
                }

                return QrContentValidationResult.Invalid(orderedErrors.Values.First(), orderedErrors);
            }

            var orderedContent = new Dictionary<string, string>();
            foreach (var field in definition.Fields)
            {
                if (values.TryGetValue(field.Key, out var value))
                {
                    orderedContent[field.Key] = value;
                }
            }

            var json = JsonSerializer.Serialize(orderedContent);
            return QrContentValidationResult.Valid(json, orderedContent);
        }

        /// <summary>
        /// Safely reads stored content JSON. Malformed or legacy rows return null,
        /// and only schema-known fields for the matched entity type are exposed.
        /// </summary>
        public static Dictionary<string, string>? TryParseStoredContent(string? entityType, string? contentJson)
        {
            var definition = GetDefinition(entityType);
            if (definition == null || string.IsNullOrWhiteSpace(contentJson))
            {
                return null;
            }

            try
            {
                using var document = JsonDocument.Parse(contentJson);
                if (document.RootElement.ValueKind != JsonValueKind.Object)
                {
                    return null;
                }

                var values = new Dictionary<string, string>();
                foreach (var field in definition.Fields)
                {
                    if (document.RootElement.TryGetProperty(field.Key, out var property)
                        && property.ValueKind == JsonValueKind.String)
                    {
                        var value = property.GetString();
                        if (!string.IsNullOrWhiteSpace(value))
                        {
                            values[field.Key] = value;
                        }
                    }
                }

                return values.Count > 0 ? values : null;
            }
            catch (JsonException)
            {
                return null;
            }
        }
    }
}
