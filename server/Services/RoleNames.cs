namespace server.Services
{
    public static class RoleNames
    {
        public const string SuperAdmin = "SuperAdmin";
        public const string OrganizationAdmin = "OrganizationAdmin";
        public const string Coach = "Coach";
        public const string Player = "Player";

        // Legacy role value kept as an authorization alias during transition.
        public const string LegacyAdmin = "Admin";

        // Comma-separated role list for [Authorize(Roles = ...)] attributes.
        public const string SuperAdminAuthorize = SuperAdmin + "," + LegacyAdmin;
        public const string SuperAdminOrOrgAdminAuthorize = SuperAdmin + "," + LegacyAdmin + "," + OrganizationAdmin;
        public const string PlayerManagementAuthorize = SuperAdmin + "," + LegacyAdmin + "," + OrganizationAdmin + "," + Coach + "," + Player;
        public const string PlayerUpdateAuthorize = SuperAdmin + "," + LegacyAdmin + "," + OrganizationAdmin + "," + Player;

        public static string? Canonicalize(string? role)
        {
            return role?.Trim().ToLowerInvariant() switch
            {
                "superadmin" or "super admin" or "super_admin" or "admin" => SuperAdmin,
                "organizationadmin" or "organization admin" or "organization_admin" or "orgadmin" => OrganizationAdmin,
                "coach" => Coach,
                "player" => Player,
                _ => null
            };
        }

        public static bool IsSuperAdmin(string? role)
        {
            return string.Equals(role, SuperAdmin, StringComparison.OrdinalIgnoreCase)
                || string.Equals(role, LegacyAdmin, StringComparison.OrdinalIgnoreCase);
        }

        public static bool IsOrganizationAdmin(string? role)
        {
            return string.Equals(role, OrganizationAdmin, StringComparison.OrdinalIgnoreCase);
        }

        public static bool IsCoach(string? role)
        {
            return string.Equals(role, Coach, StringComparison.OrdinalIgnoreCase);
        }

        public static bool IsPlayer(string? role)
        {
            return string.Equals(role, Player, StringComparison.OrdinalIgnoreCase);
        }
    }
}
