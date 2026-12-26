using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using server.DTOs;
using server.Models;

namespace server.Services
{
    public sealed record PayloadValidationResult(
        bool IsValid,
        string? Error,
        string? CanonicalJson,
        string? CanonicalType,
        object? Payload)
    {
        public static PayloadValidationResult Invalid(string error) =>
            new(false, error, null, null, null);

        public static PayloadValidationResult Valid(string type, string json, object payload) =>
            new(true, null, json, type, payload);
    }

    public class ApplicationPayloadService
    {
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
        {
            PropertyNameCaseInsensitive = true
        };

        public PayloadValidationResult Validate(string? type, JsonElement payload)
        {
            var canonicalType = ApplicationTypes.Normalize(type);
            if (canonicalType == null)
            {
                return PayloadValidationResult.Invalid(
                    "Invalid application type. Allowed types are Organization and Player.");
            }

            if (payload.ValueKind != JsonValueKind.Object)
            {
                return PayloadValidationResult.Invalid("Application payload must be a JSON object.");
            }

            try
            {
                if (canonicalType == ApplicationTypes.Organization)
                {
                    var dto = payload.Deserialize<OrganizationApplicationPayloadDto>(JsonOptions);
                    if (dto == null)
                    {
                        return PayloadValidationResult.Invalid("Application payload is required.");
                    }

                    var errors = new List<string>();
                    if (dto.Organization == null)
                    {
                        errors.Add("Organization details are required.");
                    }
                    else
                    {
                        errors.AddRange(ValidateObject(dto.Organization));
                    }

                    if (dto.Representative == null)
                    {
                        errors.Add("Representative details are required.");
                    }
                    else
                    {
                        errors.AddRange(ValidateObject(dto.Representative));
                        errors.AddRange(ValidateBirthDate(dto.Representative.BirthDate, "representative"));
                        dto.Representative.OtherSports = NormalizeSports(dto.Representative.OtherSports);
                    }

                    if (errors.Count > 0)
                    {
                        return PayloadValidationResult.Invalid(string.Join(" ", errors.Distinct()));
                    }

                    NormalizeOrganizationDetails(dto.Organization!);
                    NormalizeRepresentativeDetails(dto.Representative!);

                    var json = JsonSerializer.Serialize(dto, JsonOptions);
                    return PayloadValidationResult.Valid(canonicalType, json, dto);
                }

                var playerDto = payload.Deserialize<PlayerApplicationPayloadDto>(JsonOptions);
                if (playerDto == null)
                {
                    return PayloadValidationResult.Invalid("Application payload is required.");
                }

                var playerErrors = ValidateObject(playerDto);
                playerErrors.AddRange(ValidateBirthDate(playerDto.BirthDate, "player"));
                if (playerDto.OrganizationID.HasValue && playerDto.OrganizationID.Value <= 0)
                {
                    playerErrors.Add("OrganizationID must be a positive integer.");
                }

                if (playerErrors.Count > 0)
                {
                    return PayloadValidationResult.Invalid(string.Join(" ", playerErrors.Distinct()));
                }

                NormalizePlayerDetails(playerDto);
                playerDto.OtherSports = NormalizeSports(playerDto.OtherSports);

                var playerJson = JsonSerializer.Serialize(playerDto, JsonOptions);
                return PayloadValidationResult.Valid(canonicalType, playerJson, playerDto);
            }
            catch (JsonException)
            {
                return PayloadValidationResult.Invalid("Application payload has an invalid format.");
            }
        }

        public OrganizationApplicationPayloadDto? ParseOrganizationPayload(string payloadJson)
        {
            try
            {
                return JsonSerializer.Deserialize<OrganizationApplicationPayloadDto>(payloadJson, JsonOptions);
            }
            catch (JsonException)
            {
                return null;
            }
        }

        public PlayerApplicationPayloadDto? ParsePlayerPayload(string payloadJson)
        {
            try
            {
                return JsonSerializer.Deserialize<PlayerApplicationPayloadDto>(payloadJson, JsonOptions);
            }
            catch (JsonException)
            {
                return null;
            }
        }

        private static List<string> ValidateObject(object instance)
        {
            var results = new List<ValidationResult>();
            Validator.TryValidateObject(instance, new ValidationContext(instance), results, validateAllProperties: true);
            return results.Select(r => r.ErrorMessage ?? "One or more fields are invalid.").ToList();
        }

        private static IEnumerable<string> ValidateBirthDate(DateTime birthDate, string label)
        {
            if (birthDate == default)
            {
                yield return $"The {label} birth date is required.";
            }
            else if (birthDate.Date > DateTime.UtcNow.Date)
            {
                yield return $"The {label} birth date cannot be in the future.";
            }
        }

        private static List<string?> NormalizeSports(List<string?>? sports)
        {
            if (sports == null)
            {
                return new List<string?>();
            }

            return sports
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s!.Trim())
                .Take(20)
                .Select(s => (string?)s)
                .ToList();
        }

        private static void NormalizeOrganizationDetails(OrganizationApplicationDetailsDto organization)
        {
            organization.Name = organization.Name.Trim();
            organization.Acronym = CleanOptional(organization.Acronym);
            organization.Address = organization.Address.Trim();
            organization.ContactEmail = organization.ContactEmail.Trim();
            organization.ContactPhone = organization.ContactPhone.Trim();
            organization.Description = CleanOptional(organization.Description);
            organization.LogoUrl = CleanOptional(organization.LogoUrl);
        }

        private static void NormalizeRepresentativeDetails(RepresentativeDetailsDto representative)
        {
            representative.FirstName = representative.FirstName.Trim();
            representative.MiddleName = representative.MiddleName.Trim();
            representative.LastName = representative.LastName.Trim();
            representative.Suffix = CleanOptional(representative.Suffix);
            representative.ContactNumber = representative.ContactNumber.Trim();
            representative.Address = representative.Address.Trim();
            representative.Sex = representative.Sex.Trim();
            representative.EducationalAttainment = representative.EducationalAttainment.Trim();
            representative.Nationality = representative.Nationality.Trim();
            representative.Occupation = representative.Occupation.Trim();
        }

        private static void NormalizePlayerDetails(PlayerApplicationPayloadDto player)
        {
            player.FirstName = player.FirstName.Trim();
            player.MiddleName = player.MiddleName.Trim();
            player.LastName = player.LastName.Trim();
            player.Suffix = CleanOptional(player.Suffix);
            player.ContactNumber = player.ContactNumber.Trim();
            player.Address = player.Address.Trim();
            player.Sex = player.Sex.Trim();
            player.EducationalAttainment = player.EducationalAttainment.Trim();
            player.ProfileImageUrl = CleanOptional(player.ProfileImageUrl);
            player.Nationality = player.Nationality.Trim();
            player.Occupation = player.Occupation.Trim();
        }

        private static string? CleanOptional(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}
