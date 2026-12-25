export type JwtUser = {
  email: string | null;
  name: string | null;
  role: string | null;
  organizationId: number | null;
  sub: string | null;
  exp: number | null;
};

export type CanonicalRole = "SuperAdmin" | "OrganizationAdmin" | "Coach" | "Player";

export const ROLES: Record<CanonicalRole, CanonicalRole> = {
  SuperAdmin: "SuperAdmin",
  OrganizationAdmin: "OrganizationAdmin",
  Coach: "Coach",
  Player: "Player",
};

/**
 * Normalizes legacy/alias role names (including the old "Admin" role) to the
 * canonical PRBA role set. Unknown values are returned trimmed so callers can
 * still compare them safely against allowed roles.
 */
export function canonicalizeRole(role: string | null | undefined): string | null {
  if (!role) return null;
  const trimmed = role.trim();
  if (!trimmed) return null;

  const key = trimmed.toLowerCase().replace(/[\s_-]+/g, "");
  switch (key) {
    case "admin":
    case "superadmin":
      return ROLES.SuperAdmin;
    case "organizationadmin":
    case "orgadmin":
      return ROLES.OrganizationAdmin;
    case "coach":
      return ROLES.Coach;
    case "player":
      return ROLES.Player;
    default:
      return trimmed;
  }
}

export function hasAnyRole(
  role: string | null | undefined,
  allowedRoles: string[] | null | undefined
): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const current = canonicalizeRole(role);
  if (!current) return false;
  return allowedRoles.some((allowed) => canonicalizeRole(allowed) === current);
}

export function isSuperAdmin(role: string | null | undefined): boolean {
  return canonicalizeRole(role) === ROLES.SuperAdmin;
}

export function isOrganizationAdmin(role: string | null | undefined): boolean {
  return canonicalizeRole(role) === ROLES.OrganizationAdmin;
}

export function isPlayer(role: string | null | undefined): boolean {
  return canonicalizeRole(role) === ROLES.Player;
}

/** Landing route after login for each role. */
export function getHomeRouteForRole(role: string | null | undefined): string {
  const canonical = canonicalizeRole(role);
  if (canonical === ROLES.SuperAdmin) return "/admin";
  if (canonical === ROLES.OrganizationAdmin) return "/admin/organizations";
  return "/";
}

export function getRoleLabel(role: string | null | undefined): string {
  switch (canonicalizeRole(role)) {
    case ROLES.SuperAdmin:
      return "Super Administrator";
    case ROLES.OrganizationAdmin:
      return "Organization Administrator";
    case ROLES.Coach:
      return "Coach";
    case ROLES.Player:
      return "Player";
    default:
      return role || "Member";
  }
}

const ROLE_CLAIM_KEYS = [
  "role",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role",
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/role",
];

const EMAIL_CLAIM_KEYS = [
  "email",
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
  "unique_name",
];

export function decodeJwtPayload(token: string | null | undefined): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const jsonPayload = decodeURIComponent(
      window
        .atob(padded)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );

    const parsed = JSON.parse(jsonPayload);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch (error) {
    console.error("Failed to decode JWT", error);
    return null;
  }
}

function claimAsString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].trim();
  return null;
}

export function getRoleFromPayload(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  for (const key of ROLE_CLAIM_KEYS) {
    const value = claimAsString(payload[key]);
    if (value) return canonicalizeRole(value);
  }
  return null;
}

export function getEmailFromPayload(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  for (const key of EMAIL_CLAIM_KEYS) {
    const value = claimAsString(payload[key]);
    if (value) return value;
  }
  return null;
}

export function getUserFromToken(token: string | null | undefined): JwtUser | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  const expValue = payload.exp;
  const exp = typeof expValue === "number" ? expValue : null;

  const name =
    claimAsString(payload.name) ??
    claimAsString(payload.given_name) ??
    claimAsString(payload.preferred_username) ??
    null;

  const rawOrganizationId = payload.organizationId ?? payload.organizationID;
  const parsedOrganizationId =
    typeof rawOrganizationId === "number"
      ? rawOrganizationId
      : typeof rawOrganizationId === "string" && rawOrganizationId.trim() !== ""
      ? Number(rawOrganizationId)
      : null;

  return {
    email: getEmailFromPayload(payload),
    name,
    role: getRoleFromPayload(payload),
    organizationId:
      parsedOrganizationId !== null && Number.isFinite(parsedOrganizationId)
        ? parsedOrganizationId
        : null,
    sub: claimAsString(payload.sub),
    exp,
  };
}

export function isTokenValid(token: string | null | undefined): boolean {
  if (!token) return false;
  const user = getUserFromToken(token);
  if (!user || !user.exp) return false;
  // Treat tokens expiring within the next 30 seconds as expired.
  return user.exp * 1000 > Date.now() + 30_000;
}

export function getRoleFromToken(token: string | null | undefined): string | null {
  return getUserFromToken(token)?.role ?? null;
}

export function getInitials(name: string | null | undefined, fallback = "AD"): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
