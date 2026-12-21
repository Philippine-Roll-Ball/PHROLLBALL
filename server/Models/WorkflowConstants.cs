namespace server.Models
{
    public static class OrganizationStatuses
    {
        public const string Pending = "Pending";
        public const string Approved = "Approved";
        public const string Rejected = "Rejected";
        public const string Inactive = "Inactive";

        public static readonly string[] All =
        {
            Pending,
            Approved,
            Rejected,
            Inactive
        };

        public static string? Normalize(string? status)
        {
            return status?.Trim().ToLowerInvariant() switch
            {
                "pending" => Pending,
                "approved" => Approved,
                "rejected" => Rejected,
                "inactive" => Inactive,
                _ => null
            };
        }
    }

    public static class ApplicationTypes
    {
        public const string Organization = "Organization";
        public const string Player = "Player";

        public static string? Normalize(string? type)
        {
            return type?.Trim().ToLowerInvariant() switch
            {
                "organization" or "organisation" or "org" => Organization,
                "player" or "athlete" => Player,
                _ => null
            };
        }
    }

    public static class ApplicationStatuses
    {
        public const string Draft = "Draft";
        public const string Submitted = "Submitted";
        public const string UnderReview = "UnderReview";
        public const string NeedsRevision = "NeedsRevision";
        public const string Approved = "Approved";
        public const string Rejected = "Rejected";

        public static readonly string[] All =
        {
            Draft,
            Submitted,
            UnderReview,
            NeedsRevision,
            Approved,
            Rejected
        };

        public static string? Normalize(string? status)
        {
            return status?.Trim().ToLowerInvariant() switch
            {
                "draft" => Draft,
                "submitted" => Submitted,
                "underreview" or "under_review" or "under review" => UnderReview,
                "needsrevision" or "needs_revision" or "needs revision" or "revision" => NeedsRevision,
                "approved" => Approved,
                "rejected" => Rejected,
                _ => null
            };
        }

        public static bool IsFinal(string? status)
        {
            return string.Equals(status, Approved, StringComparison.OrdinalIgnoreCase)
                || string.Equals(status, Rejected, StringComparison.OrdinalIgnoreCase);
        }
    }
}
