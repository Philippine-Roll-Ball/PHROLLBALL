using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.Models;

namespace server.Services
{
    public static partial class ContentHelpers
    {
        [GeneratedRegex("[^a-z0-9]+", RegexOptions.Compiled)]
        private static partial Regex NonSlugCharacters();

        public static string? CleanOptional(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }

        public static string Slugify(string? value, string fallback = "item")
        {
            var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();
            var slug = NonSlugCharacters().Replace(normalized, "-").Trim('-');
            if (slug.Length > 100)
            {
                slug = slug[..100].Trim('-');
            }

            return string.IsNullOrWhiteSpace(slug) ? fallback : slug;
        }

        public static string Truncate(string? value, int maxLength)
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                return string.Empty;
            }

            var normalized = Regex.Replace(value.Trim(), @"\s+", " ");
            if (normalized.Length <= maxLength)
            {
                return normalized;
            }

            return normalized[..Math.Max(1, maxLength - 1)].TrimEnd() + "…";
        }

        public static bool IsEventUpcoming(Tournament tournament, DateTime now)
        {
            var referenceDate = now.Date;
            if (tournament.EndDate.HasValue)
            {
                return tournament.EndDate.Value.Date >= referenceDate;
            }

            if (tournament.StartDate.HasValue)
            {
                return tournament.StartDate.Value.Date >= referenceDate;
            }

            return false;
        }
    }

    public sealed class ContentLookupService
    {
        private readonly AppDbContext _context;

        public ContentLookupService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<ContentOption?> GetOptionForScopeAsync(
            int? optionId,
            string scope,
            bool requireActive = true,
            CancellationToken cancellationToken = default,
            bool asNoTracking = true)
        {
            if (!optionId.HasValue)
            {
                return null;
            }

            var query = _context.ContentOptions.AsQueryable();
            if (asNoTracking)
            {
                query = query.AsNoTracking();
            }

            query = query.Where(o => o.OptionID == optionId.Value && o.Scope == scope);

            if (requireActive)
            {
                query = query.Where(o => o.IsActive);
            }

            return await query.FirstOrDefaultAsync(cancellationToken);
        }

        public async Task<ContentOption?> GetDefaultOptionAsync(
            string scope,
            string? preferredSlug = null,
            CancellationToken cancellationToken = default)
        {
            var options = await _context.ContentOptions
                .Where(o => o.Scope == scope && o.IsActive)
                .OrderBy(o => o.SortOrder)
                .ThenBy(o => o.OptionID)
                .ToListAsync(cancellationToken);

            if (options.Count == 0)
            {
                return null;
            }

            if (!string.IsNullOrWhiteSpace(preferredSlug))
            {
                var preferred = options.FirstOrDefault(o =>
                    string.Equals(o.Slug, preferredSlug, StringComparison.OrdinalIgnoreCase));
                if (preferred != null)
                {
                    return preferred;
                }
            }

            return options[0];
        }
    }
}
