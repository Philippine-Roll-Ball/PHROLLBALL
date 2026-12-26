namespace server.Models
{
    public static class ContentStatuses
    {
        public const string Draft = "Draft";
        public const string Published = "Published";
        public const string Archived = "Archived";

        public static readonly string[] All = { Draft, Published, Archived };

        public static string? Normalize(string? status)
        {
            return status?.Trim().ToLowerInvariant() switch
            {
                "draft" => Draft,
                "published" or "publish" => Published,
                "archived" or "archive" => Archived,
                _ => null
            };
        }
    }

    public sealed record ContentOptionScopeDefinition(string Value, string Label, string Description);

    public static class ContentOptionScopes
    {
        public const string EventCategory = "EventCategory";
        public const string NewsCategory = "NewsCategory";
        public const string GalleryCategory = "GalleryCategory";
        public const string InquiryStatus = "InquiryStatus";
        public const string EventRegistrationStatus = "EventRegistrationStatus";

        public static readonly ContentOptionScopeDefinition[] Definitions =
        {
            new(EventCategory, "Event categories", "Types or categories used to classify PRBA events."),
            new(NewsCategory, "News categories", "Categories used to classify news and announcements."),
            new(GalleryCategory, "Gallery categories", "Albums or categories for gallery images."),
            new(InquiryStatus, "Inquiry statuses", "Workflow statuses for contact inquiries."),
            new(EventRegistrationStatus, "Event registration statuses", "Statuses for organization event registrations.")
        };

        public static string? Normalize(string? scope)
        {
            if (string.IsNullOrWhiteSpace(scope))
            {
                return null;
            }

            var trimmed = scope.Trim();
            foreach (var definition in Definitions)
            {
                if (string.Equals(definition.Value, trimmed, StringComparison.OrdinalIgnoreCase))
                {
                    return definition.Value;
                }
            }

            return null;
        }

        public static string GetLabel(string scope)
        {
            return Definitions.FirstOrDefault(d => d.Value == scope)?.Label ?? scope;
        }
    }

    public static class ContactChannelDisplayTypes
    {
        public const string Card = "Card";
        public const string Map = "Map";

        public static readonly string[] All = { Card, Map };

        public static string? Normalize(string? displayType)
        {
            return displayType?.Trim().ToLowerInvariant() switch
            {
                null or "" or "card" => Card,
                "map" or "mapembed" or "map_embed" or "map-embed" => Map,
                _ => null
            };
        }
    }

    public sealed record ContactChannelIconDefinition(string Value, string Label);

    public static class ContactChannelIcons
    {
        public static readonly ContactChannelIconDefinition[] All =
        {
            new("mail", "Email"),
            new("phone", "Phone"),
            new("map-pin", "Location pin"),
            new("facebook", "Facebook"),
            new("youtube", "YouTube"),
            new("instagram", "Instagram"),
            new("globe", "Website / globe"),
            new("message-circle", "Message"),
            new("clock", "Clock / schedule"),
            new("building", "Building / organization"),
            new("users", "Users / people"),
            new("calendar", "Calendar / events"),
            new("newspaper", "Newspaper / news"),
            new("image", "Image / gallery"),
            new("trophy", "Trophy / achievements"),
            new("award", "Award / recognition"),
            new("activity", "Activity / analytics")
        };

        public static string? Normalize(string? icon)
        {
            if (string.IsNullOrWhiteSpace(icon))
            {
                return null;
            }

            var trimmed = icon.Trim().ToLowerInvariant();
            return All.FirstOrDefault(i => i.Value == trimmed)?.Value;
        }
    }

    public sealed record StatisticSourceDefinition(string Value, string Label, string Description);

    public static class StatisticSources
    {
        public const string Organizations = "Organizations";
        public const string Players = "Players";
        public const string Coaches = "Coaches";
        public const string Events = "Events";
        public const string UpcomingEvents = "UpcomingEvents";
        public const string News = "News";
        public const string GalleryImages = "GalleryImages";
        public const string ActiveMemberships = "ActiveMemberships";
        public const string ApprovedOrganizations = "ApprovedOrganizations";
        public const string Custom = "Custom";

        public static readonly StatisticSourceDefinition[] Definitions =
        {
            new(Organizations, "Approved organizations", "Number of approved PRBA-affiliated organizations."),
            new(Players, "Registered players", "Total number of registered player records."),
            new(Coaches, "Registered coaches", "Total number of registered coach records."),
            new(Events, "Published events", "Number of published events on the public website."),
            new(UpcomingEvents, "Upcoming published events", "Published events whose end date is today or later."),
            new(News, "Published news", "Number of published news and announcements."),
            new(GalleryImages, "Published gallery images", "Number of published images in the managed gallery."),
            new(ActiveMemberships, "Active memberships", "Player records with an active membership status."),
            new(ApprovedOrganizations, "Approved organizations (legacy key)", "Alias for approved organizations."),
            new(Custom, "Custom value", "Use a manually entered value managed by an administrator.")
        };

        public static string? Normalize(string? source)
        {
            if (string.IsNullOrWhiteSpace(source))
            {
                return null;
            }

            var trimmed = source.Trim();
            return Definitions.FirstOrDefault(d => string.Equals(d.Value, trimmed, StringComparison.OrdinalIgnoreCase))?.Value;
        }

        public static string GetLabel(string source)
        {
            return Definitions.FirstOrDefault(d => d.Value == source)?.Label ?? source;
        }
    }
}
