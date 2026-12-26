import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hook/useAuth";
import {
  formatDateOnly,
  formatDateTime,
  getApiErrorMessage,
  getTodayDateInputValue,
} from "@/lib/apiError";
import { getRoleLabel, isOrganizationAdmin, isPlayer, isSuperAdmin } from "@/lib/jwt";
import { listPublicOrganizations } from "@/services/organizationService";
import {
  listPlayers,
  updatePlayer,
  type PlayerRecord,
  type UpdatePlayerPayload,
} from "@/services/playerService";

const PAGE_SIZE = 10;

const MEMBERSHIP_FILTERS = ["Active", "Inactive", "Pending", "Expired"];

const MEMBERSHIP_BADGE_STYLES: Record<string, string> = {
  Active: "bg-emerald-100 text-emerald-800",
  Inactive: "bg-muted text-muted-foreground",
  Pending: "bg-amber-100 text-amber-800",
  Expired: "bg-rose-100 text-rose-800",
};

type PlayerFormState = {
  firstName: string;
  middleName: string;
  lastName: string;
  suffix: string;
  contactNumber: string;
  birthDate: string;
  address: string;
  sex: string;
  educationalAttainment: string;
  nationality: string;
  occupation: string;
  profileImageUrl: string;
  otherSports: string;
  organizationID: string;
};

function dateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function formFromPlayer(player: PlayerRecord): PlayerFormState {
  return {
    firstName: player.firstName ?? "",
    middleName: player.middleName ?? "",
    lastName: player.lastName ?? "",
    suffix: player.suffix ?? "",
    contactNumber: player.contactNumber ?? "",
    birthDate: dateInputValue(player.birthDate),
    address: player.address ?? "",
    sex: player.sex ?? "",
    educationalAttainment: player.educationalAttainment ?? "",
    nationality: player.nationality ?? "",
    occupation: player.occupation ?? "",
    profileImageUrl: player.profileImageUrl ?? "",
    otherSports: (player.otherSports ?? []).filter(Boolean).join(", "),
    organizationID: player.organizationID != null ? String(player.organizationID) : "",
  };
}

function sportsText(sports: Array<string | null> | null | undefined): string {
  const cleaned = (sports ?? []).filter((entry): entry is string => Boolean(entry && entry.trim()));
  return cleaned.length > 0 ? cleaned.join(", ") : "—";
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground break-words">{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border p-4">
      <h3 className="font-semibold text-foreground mb-3">{title}</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">{children}</dl>
    </section>
  );
}

function FormField({
  id,
  label,
  required,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-foreground mb-1">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function Member() {
  const { role } = useAuth();
  const queryClient = useQueryClient();

  const isSuperAdminRole = isSuperAdmin(role);
  const isOrgAdminRole = isOrganizationAdmin(role);
  const isPlayerRole = isPlayer(role);
  const canAssignOrganization = isSuperAdminRole;
  const hasAnyEditAccess = isSuperAdminRole || isOrgAdminRole || isPlayerRole;

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<PlayerRecord | null>(null);
  const [modalMode, setModalMode] = useState<"view" | "edit">("view");
  const [form, setForm] = useState<PlayerFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const playersQuery = useQuery({
    queryKey: ["players", { appliedSearch, statusFilter, page }],
    queryFn: () =>
      listPlayers({
        search: appliedSearch || undefined,
        membershipStatus: statusFilter || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const organizationsQuery = useQuery({
    queryKey: ["public-organizations"],
    queryFn: listPublicOrganizations,
    enabled: canAssignOrganization,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdatePlayerPayload }) =>
      updatePlayer(id, payload),
  });

  const players = playersQuery.data?.items ?? [];
  const total = playersQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(total, page * PAGE_SIZE);
  const activeOnPage = players.filter(
    (player) => (player.membershipStatus ?? "").toLowerCase() === "active"
  ).length;
  const hasActiveFilters = appliedSearch !== "" || statusFilter !== "";

  const accessSummary = isSuperAdminRole
    ? "All players"
    : isOrgAdminRole
    ? "Your organization"
    : isPlayerRole
    ? "Own profile"
    : getRoleLabel(role);
  const accessDescription = isSuperAdminRole
    ? "Full access to all player records"
    : isOrgAdminRole
    ? "Scoped to players in your organization"
    : isPlayerRole
    ? "You can view and update your own record"
    : role
    ? "View-only access"
    : "";

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("");
    setPage(1);
  };

  const openView = (player: PlayerRecord) => {
    setSelected(player);
    setModalMode("view");
    setForm(null);
    setFormError(null);
  };

  const openEdit = (player: PlayerRecord) => {
    setSelected(player);
    setModalMode("edit");
    setForm(formFromPlayer(player));
    setFormError(null);
  };

  const closeModal = () => {
    if (saving) return;
    setSelected(null);
    setForm(null);
    setFormError(null);
  };

  const updateField = (field: keyof PlayerFormState, value: string) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !selected) return;

    const requiredFields: Array<[keyof PlayerFormState, string]> = [
      ["firstName", "First name"],
      ["middleName", "Middle name"],
      ["lastName", "Last name"],
      ["contactNumber", "Contact number"],
      ["birthDate", "Birth date"],
      ["address", "Address"],
      ["sex", "Sex"],
      ["educationalAttainment", "Educational attainment"],
      ["nationality", "Nationality"],
      ["occupation", "Occupation"],
    ];

    for (const [field, label] of requiredFields) {
      if (!String(form[field] ?? "").trim()) {
        setFormError(`${label} is required.`);
        return;
      }
    }

    const birthDate = new Date(`${form.birthDate}T00:00:00`);
    if (Number.isNaN(birthDate.getTime()) || birthDate.getTime() > Date.now()) {
      setFormError("Birth date must be a valid date that is not in the future.");
      return;
    }

    const otherSports = form.otherSports
      .split(",")
      .map((sport) => sport.trim())
      .filter(Boolean);

    if (otherSports.length > 50) {
      setFormError("Please list 50 sports or fewer.");
      return;
    }
    if (otherSports.some((sport) => sport.length > 50)) {
      setFormError("Each sport entry must be 50 characters or fewer.");
      return;
    }

    const payload: UpdatePlayerPayload = {
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim(),
      lastName: form.lastName.trim(),
      suffix: form.suffix.trim(),
      contactNumber: form.contactNumber.trim(),
      birthDate: form.birthDate,
      address: form.address.trim(),
      sex: form.sex.trim(),
      educationalAttainment: form.educationalAttainment.trim(),
      nationality: form.nationality.trim(),
      occupation: form.occupation.trim(),
      profileImageUrl: form.profileImageUrl.trim(),
      otherSports,
    };

    if (
      canAssignOrganization &&
      form.organizationID !== "" &&
      Number(form.organizationID) !== selected.organizationID
    ) {
      payload.organizationID = Number(form.organizationID);
    }

    setFormError(null);
    setSaving(true);
    try {
      const updated = await updateMutation.mutateAsync({ id: selected.userID, payload });
      setSelected(updated);
      setModalMode("view");
      setForm(null);
      setSuccessMessage(`${updated.fullName || "Player"} was updated.`);
      await queryClient.invalidateQueries({ queryKey: ["players"] });
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to update the player record."));
    } finally {
      setSaving(false);
    }
  };

  const approvedOrganizations = organizationsQuery.data ?? [];
  const currentOrganizationIsMissing =
    selected?.organizationID != null &&
    !approvedOrganizations.some((org) => org.organizationID === selected.organizationID);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {!hasAnyEditAccess && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
          <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">View-only access</p>
            <p className="mt-1">
              Your role can review player records in your assigned scope but cannot edit them.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Player Records</p>
          <h2 className="text-3xl font-bold text-primary">{total}</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {hasActiveFilters ? "Matching current filters" : "In your access scope"}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Active on This Page</p>
          <h2 className="text-3xl font-bold text-foreground">{activeOnPage}</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {total > 0 ? `Records ${rangeStart}–${rangeEnd} of ${total}` : "No records to show"}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Your Access</p>
          <h2 className="text-xl font-bold text-foreground">{accessSummary}</h2>
          <p className="text-xs text-muted-foreground mt-1">{accessDescription}</p>
        </div>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <span className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            {successMessage}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="p-0.5 rounded hover:bg-emerald-100"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div className="lg:col-span-2">
          <label htmlFor="member-search" className="block text-sm font-medium text-foreground mb-1">
            Search
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="member-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, email, contact number, or player number"
              className="w-full pl-9 pr-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="member-membership-filter"
            className="block text-sm font-medium text-foreground mb-1"
          >
            Membership Status
          </label>
          <select
            id="member-membership-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All Statuses</option>
            {MEMBERSHIP_FILTERS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm">
            <Search className="w-4 h-4" aria-hidden="true" />
            Apply search
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasActiveFilters && searchInput === ""}
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Clear
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void playersQuery.refetch()}
            disabled={playersQuery.isFetching}
          >
            <RefreshCw
              className={`w-4 h-4 ${playersQuery.isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </form>

      <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
        Showing {rangeStart}–{rangeEnd} of {total} player records
      </p>

      {/* Table states */}
      {playersQuery.isLoading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Loading player records...
        </div>
      ) : playersQuery.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 mx-auto mb-2" aria-hidden="true" />
          <p>{getApiErrorMessage(playersQuery.error, "Unable to load player records.")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void playersQuery.refetch()}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : players.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Users className="w-8 h-8 mx-auto text-muted-foreground mb-3" aria-hidden="true" />
          <p className="font-medium text-foreground">No player records found</p>
          <p className="text-sm text-muted-foreground mt-1">
            {hasActiveFilters
              ? "No players match the current search and membership filters."
              : "Approved player applications will create player records here."}
          </p>
        </div>
      ) : (
        <>
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <table className="w-full min-w-[900px] table-auto">
              <caption className="sr-only">PRBA player records</caption>
              <thead>
                <tr className="bg-muted/50 text-left text-sm">
                  <th scope="col" className="px-4 py-3 font-medium">Player</th>
                  <th scope="col" className="px-4 py-3 font-medium">Player Number</th>
                  <th scope="col" className="px-4 py-3 font-medium">Organization / Team</th>
                  <th scope="col" className="px-4 py-3 font-medium">Membership</th>
                  <th scope="col" className="px-4 py-3 font-medium">Contact</th>
                  <th scope="col" className="px-4 py-3 font-medium">Registered</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => {
                  const membership = player.membershipStatus ?? "";
                  return (
                    <tr
                      key={player.userID}
                      className="border-t hover:bg-muted/40 transition-colors"
                    >
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-foreground">{player.fullName || "—"}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 break-all">
                          {player.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        {player.playerNumber ? (
                          <span className="font-mono text-xs font-medium text-foreground">
                            {player.playerNumber}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not assigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-sm">
                        <p className="text-foreground">{player.organizationName || "—"}</p>
                        {player.teamName && (
                          <p className="text-xs text-muted-foreground mt-0.5">{player.teamName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                            MEMBERSHIP_BADGE_STYLES[membership] ??
                            "bg-muted text-muted-foreground"
                          }`}
                        >
                          {membership || "Unknown"}
                        </span>
                        {player.membershipExpiresAt && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Expires {formatDateOnly(player.membershipExpiresAt)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-sm text-foreground">
                        {player.contactNumber || "—"}
                      </td>
                      <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                        {formatDateOnly(player.dateRegistered)}
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openView(player)}
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                            View
                          </Button>
                          {hasAnyEditAccess && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(player)}
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                              Edit
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1 || playersQuery.isFetching}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages || playersQuery.isFetching}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Player detail / edit modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="player-modal-title"
            className="w-full max-w-3xl rounded-xl border border-border bg-card shadow-xl my-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 id="player-modal-title" className="text-lg font-semibold text-foreground">
                  {modalMode === "edit" ? "Edit Player" : selected.fullName || "Player Details"}
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5 break-all">
                  {selected.email}
                  {selected.playerNumber ? ` · ${selected.playerNumber}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-50"
                aria-label="Close player details"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {modalMode === "view" ? (
                <>
                  <div className="flex flex-wrap justify-end">
                    {hasAnyEditAccess && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(selected)}
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                        Edit Profile
                      </Button>
                    )}
                  </div>

                  <DetailSection title="Personal Information">
                    <DetailRow label="First Name" value={selected.firstName || "—"} />
                    <DetailRow label="Middle Name" value={selected.middleName || "—"} />
                    <DetailRow label="Last Name" value={selected.lastName || "—"} />
                    <DetailRow label="Suffix" value={selected.suffix || "—"} />
                    <DetailRow label="Birth Date" value={formatDateOnly(selected.birthDate)} />
                    <DetailRow label="Sex" value={selected.sex || "—"} />
                    <DetailRow label="Nationality" value={selected.nationality || "—"} />
                    <DetailRow label="Contact Number" value={selected.contactNumber || "—"} />
                    <DetailRow label="Email" value={selected.email || "—"} />
                    <DetailRow label="Address" value={selected.address || "—"} />
                  </DetailSection>

                  <DetailSection title="Membership">
                    <DetailRow
                      label="Player Number"
                      value={selected.playerNumber || "Not assigned"}
                    />
                    <DetailRow
                      label="Membership Status"
                      value={
                        <span
                          className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                            MEMBERSHIP_BADGE_STYLES[selected.membershipStatus ?? ""] ??
                            "bg-muted text-muted-foreground"
                          }`}
                        >
                          {selected.membershipStatus || "Unknown"}
                        </span>
                      }
                    />
                    <DetailRow
                      label="Membership Expires"
                      value={
                        selected.membershipExpiresAt
                          ? formatDateOnly(selected.membershipExpiresAt)
                          : "No expiration date"
                      }
                    />
                    <DetailRow label="Role" value={getRoleLabel(selected.role)} />
                    <DetailRow
                      label="Date Registered"
                      value={formatDateTime(selected.dateRegistered)}
                    />
                  </DetailSection>

                  <DetailSection title="Organization & Team">
                    <DetailRow label="Organization" value={selected.organizationName || "Unassigned"} />
                    <DetailRow label="Team" value={selected.teamName || "Unassigned"} />
                  </DetailSection>

                  <DetailSection title="Additional Information">
                    <DetailRow
                      label="Educational Attainment"
                      value={selected.educationalAttainment || "—"}
                    />
                    <DetailRow label="Occupation" value={selected.occupation || "—"} />
                    <DetailRow label="Other Sports" value={sportsText(selected.otherSports)} />
                    <DetailRow label="Profile Image URL" value={selected.profileImageUrl || "—"} />
                  </DetailSection>
                </>
              ) : (
                form && (
                  <form onSubmit={handleSave} className="space-y-4">
                    {formError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                      >
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField id="player-first-name" label="First Name" required>
                        <input
                          id="player-first-name"
                          type="text"
                          required
                          maxLength={50}
                          value={form.firstName}
                          onChange={(event) => updateField("firstName", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-middle-name" label="Middle Name" required>
                        <input
                          id="player-middle-name"
                          type="text"
                          required
                          maxLength={50}
                          value={form.middleName}
                          onChange={(event) => updateField("middleName", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-last-name" label="Last Name" required>
                        <input
                          id="player-last-name"
                          type="text"
                          required
                          maxLength={50}
                          value={form.lastName}
                          onChange={(event) => updateField("lastName", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-suffix" label="Suffix">
                        <input
                          id="player-suffix"
                          type="text"
                          maxLength={5}
                          value={form.suffix}
                          onChange={(event) => updateField("suffix", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-contact" label="Contact Number" required>
                        <input
                          id="player-contact"
                          type="text"
                          required
                          maxLength={11}
                          value={form.contactNumber}
                          onChange={(event) => updateField("contactNumber", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-birth-date" label="Birth Date" required>
                        <input
                          id="player-birth-date"
                          type="date"
                          required
                          value={form.birthDate}
                          max={getTodayDateInputValue()}
                          onChange={(event) => updateField("birthDate", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-sex" label="Sex" required>
                        <select
                          id="player-sex"
                          required
                          value={form.sex}
                          onChange={(event) => updateField("sex", event.target.value)}
                          className={inputClass}
                        >
                          <option value="" disabled>
                            Select sex
                          </option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          {form.sex && form.sex !== "Male" && form.sex !== "Female" && (
                            <option value={form.sex}>{form.sex}</option>
                          )}
                        </select>
                      </FormField>
                      <FormField id="player-nationality" label="Nationality" required>
                        <input
                          id="player-nationality"
                          type="text"
                          required
                          maxLength={15}
                          value={form.nationality}
                          onChange={(event) => updateField("nationality", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-education" label="Educational Attainment" required>
                        <input
                          id="player-education"
                          type="text"
                          required
                          maxLength={30}
                          value={form.educationalAttainment}
                          onChange={(event) =>
                            updateField("educationalAttainment", event.target.value)
                          }
                          className={inputClass}
                        />
                      </FormField>
                      <FormField id="player-occupation" label="Occupation" required>
                        <input
                          id="player-occupation"
                          type="text"
                          required
                          maxLength={30}
                          value={form.occupation}
                          onChange={(event) => updateField("occupation", event.target.value)}
                          className={inputClass}
                        />
                      </FormField>
                    </div>

                    <FormField id="player-address" label="Address" required>
                      <input
                        id="player-address"
                        type="text"
                        required
                        maxLength={100}
                        value={form.address}
                        onChange={(event) => updateField("address", event.target.value)}
                        className={inputClass}
                      />
                    </FormField>

                    <FormField id="player-sports" label="Other Sports">
                      <input
                        id="player-sports"
                        type="text"
                        value={form.otherSports}
                        onChange={(event) => updateField("otherSports", event.target.value)}
                        placeholder="Comma-separated, e.g. Roll Ball, Basketball"
                        className={inputClass}
                      />
                    </FormField>

                    <FormField id="player-profile-image" label="Profile Image URL">
                      <input
                        id="player-profile-image"
                        type="url"
                        maxLength={255}
                        value={form.profileImageUrl}
                        onChange={(event) => updateField("profileImageUrl", event.target.value)}
                        placeholder="https://example.com/photo.png"
                        className={inputClass}
                      />
                    </FormField>

                    {canAssignOrganization && (
                      <FormField id="player-organization" label="Organization">
                        <select
                          id="player-organization"
                          value={form.organizationID}
                          onChange={(event) => updateField("organizationID", event.target.value)}
                          className={inputClass}
                        >
                          {selected.organizationID == null ? (
                            <option value="">No organization assigned</option>
                          ) : (
                            <option value="" disabled>
                              Select an approved organization
                            </option>
                          )}
                          {currentOrganizationIsMissing && selected.organizationID != null && (
                            <option value={String(selected.organizationID)}>
                              {selected.organizationName ?? `Organization #${selected.organizationID}`}{" "}
                              (current)
                            </option>
                          )}
                          {approvedOrganizations.map((org) => (
                            <option key={org.organizationID} value={String(org.organizationID)}>
                              {org.name}
                              {org.acronym ? ` (${org.acronym})` : ""}
                            </option>
                          ))}
                        </select>
                        <p className="text-xs text-muted-foreground mt-1">
                          Players can only be assigned to approved organizations.
                          {organizationsQuery.isError &&
                            " Approved organizations could not be loaded right now."}
                        </p>
                      </FormField>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setModalMode("view");
                          setForm(null);
                          setFormError(null);
                        }}
                        disabled={saving}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={saving}>
                        {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        Save Changes
                      </Button>
                    </div>
                  </form>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
