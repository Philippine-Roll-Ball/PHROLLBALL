import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hook/useAuth";
import { formatDateOnly, getApiErrorMessage } from "@/lib/apiError";
import { isSuperAdmin } from "@/lib/jwt";
import {
  createOrganization,
  listOrganizations,
  ORGANIZATION_STATUSES,
  updateOrganization,
  updateOrganizationStatus,
  type Organization,
  type OrganizationPayload,
} from "@/services/organizationService";

type OrganizationFormState = {
  name: string;
  acronym: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  description: string;
  logoUrl: string;
  status: string;
};

const EMPTY_FORM: OrganizationFormState = {
  name: "",
  acronym: "",
  address: "",
  contactEmail: "",
  contactPhone: "",
  description: "",
  logoUrl: "",
  status: "Pending",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  Approved: "bg-emerald-100 text-emerald-800",
  Pending: "bg-amber-100 text-amber-800",
  Rejected: "bg-rose-100 text-rose-800",
  Inactive: "bg-muted text-muted-foreground",
};

function formFromOrganization(org: Organization): OrganizationFormState {
  return {
    name: org.name ?? "",
    acronym: org.acronym ?? "",
    address: org.address ?? "",
    contactEmail: org.contactEmail ?? "",
    contactPhone: org.contactPhone ?? "",
    description: org.description ?? "",
    logoUrl: org.logoUrl ?? "",
    status: org.status ?? "Pending",
  };
}

function cleanOptional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export default function Organizations() {
  const { role } = useAuth();
  const canManageAll = isSuperAdmin(role);
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState<OrganizationFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const organizationsQuery = useQuery({
    queryKey: ["organizations", { canManageAll, appliedSearch, statusFilter }],
    queryFn: () =>
      listOrganizations({
        status: canManageAll ? statusFilter : undefined,
        search: appliedSearch,
      }),
  });

  const organizations = organizationsQuery.data ?? [];
  const totalShown = organizations.length;
  const approvedCount = organizations.filter((org) => org.status === "Approved").length;
  const pendingCount = organizations.filter((org) => org.status === "Pending").length;

  const createMutation = useMutation({
    mutationFn: (payload: OrganizationPayload) => createOrganization(payload),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: OrganizationPayload }) =>
      updateOrganization(id, payload),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      updateOrganizationStatus(id, status),
  });

  const refreshOrganizations = () =>
    queryClient.invalidateQueries({ queryKey: ["organizations"] });

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEditForm = (org: Organization) => {
    setEditingId(org.organizationID);
    setForm(formFromOrganization(org));
    setFormError(null);
    setSuccessMessage(null);
  };

  const closeForm = () => {
    if (saving) return;
    setForm(null);
    setEditingId(null);
    setFormError(null);
  };

  const updateFormField = (field: keyof OrganizationFormState, value: string) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("");
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    const name = form.name.trim();
    const address = form.address.trim();
    const contactEmail = form.contactEmail.trim();
    const contactPhone = form.contactPhone.trim();

    if (!name || !address || !contactEmail || !contactPhone) {
      setFormError("Name, address, contact email, and contact phone are required.");
      return;
    }

    const payload: OrganizationPayload = {
      name,
      acronym: cleanOptional(form.acronym),
      address,
      contactEmail,
      contactPhone,
      description: cleanOptional(form.description),
      logoUrl: cleanOptional(form.logoUrl),
    };

    setFormError(null);
    setActionError(null);
    setSaving(true);

    try {
      if (editingId !== null) {
        await updateMutation.mutateAsync({ id: editingId, payload });
        setSuccessMessage(`"${name}" was updated.`);
      } else {
        await createMutation.mutateAsync({
          ...payload,
          status: canManageAll ? form.status : undefined,
        });
        setSuccessMessage(`"${name}" was created.`);
      }
      setForm(null);
      setEditingId(null);
      await refreshOrganizations();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to save the organization."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (org: Organization, nextStatus: string) => {
    if (!canManageAll || nextStatus === org.status) return;
    setActionError(null);
    setSuccessMessage(null);
    setStatusBusyId(org.organizationID);

    try {
      await statusMutation.mutateAsync({ id: org.organizationID, status: nextStatus });
      setSuccessMessage(`"${org.name}" status changed to ${nextStatus}.`);
      await refreshOrganizations();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update the organization status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const hasActiveFilters = canManageAll && (appliedSearch !== "" || statusFilter !== "");

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {!canManageAll && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
          <Building2 className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Your organization profile</p>
            <p className="mt-1">
              You can view and update the profile for your own organization. Contact a Super
              Administrator to change its approval status.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">
            {canManageAll ? "Organizations Shown" : "Your Organization"}
          </p>
          <h2 className="text-3xl font-bold text-primary">{totalShown}</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Approved</p>
          <h2 className="text-3xl font-bold text-foreground">{approvedCount}</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Pending Review</p>
          <h2 className="text-3xl font-bold text-foreground">{pendingCount}</h2>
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

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-0.5 rounded hover:bg-red-100"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        {canManageAll ? (
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full lg:max-w-2xl"
          >
            <div className="sm:col-span-2">
              <label
                htmlFor="organization-search"
                className="block text-sm font-medium text-foreground mb-1"
              >
                Search
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="organization-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search name, acronym, address, contact"
                  className="w-full pl-9 pr-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="organization-status-filter"
                className="block text-sm font-medium text-foreground mb-1"
              >
                Status
              </label>
              <select
                id="organization-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All Statuses</option>
                {ORGANIZATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm">
                <Search className="w-4 h-4" aria-hidden="true" />
                Apply search
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearSearch}
                disabled={!hasActiveFilters && searchInput === ""}
              >
                <X className="w-4 h-4" aria-hidden="true" />
                Clear filters
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void organizationsQuery.refetch()}
                disabled={organizationsQuery.isFetching}
              >
                <RefreshCw
                  className={`w-4 h-4 ${organizationsQuery.isFetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>
          </form>
        ) : (
          <div>
            <p className="text-sm font-medium text-foreground">Organization profile</p>
            <p className="text-sm text-muted-foreground">
              Keep your organization&apos;s contact details up to date.
            </p>
          </div>
        )}

        {canManageAll && (
          <Button type="button" onClick={openCreateForm} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Organization
          </Button>
        )}
      </div>

      {/* Table states */}
      {organizationsQuery.isLoading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Loading organizations...
        </div>
      ) : organizationsQuery.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 mx-auto mb-2" aria-hidden="true" />
          <p>{getApiErrorMessage(organizationsQuery.error, "Unable to load organizations.")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void organizationsQuery.refetch()}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : organizations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Building2 className="w-8 h-8 mx-auto text-muted-foreground mb-3" aria-hidden="true" />
          <p className="font-medium text-foreground">No organizations found</p>
          <p className="text-sm text-muted-foreground mt-1">
            {hasActiveFilters
              ? "No organizations match the current search and status filters."
              : canManageAll
              ? "Create an organization or approve an organization application to get started."
              : "Your account is not linked to an organization profile yet."}
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-x-auto">
          <table className="w-full min-w-[900px] table-auto">
            <caption className="sr-only">PRBA organizations</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Organization</th>
                <th scope="col" className="px-4 py-3 font-medium">Contact</th>
                <th scope="col" className="px-4 py-3 font-medium">Address</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Approval</th>
                <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((org) => {
                const statusBusy = statusBusyId === org.organizationID;
                return (
                  <tr key={org.organizationID} className="border-t hover:bg-muted/40 transition-colors">
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-foreground">{org.name}</p>
                      {org.acronym && (
                        <p className="text-xs text-muted-foreground mt-0.5">{org.acronym}</p>
                      )}
                      {org.description && (
                        <p className="text-xs text-muted-foreground mt-1 max-w-xs line-clamp-2">
                          {org.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-sm">
                      <p className="text-foreground break-all">{org.contactEmail}</p>
                      <p className="text-muted-foreground mt-0.5">{org.contactPhone}</p>
                    </td>
                    <td className="px-4 py-3 align-top text-sm text-foreground max-w-xs">
                      {org.address}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {canManageAll ? (
                        <div className="flex items-center gap-2">
                          <label htmlFor={`org-status-${org.organizationID}`} className="sr-only">
                            Change status for {org.name}
                          </label>
                          <select
                            id={`org-status-${org.organizationID}`}
                            value={org.status}
                            disabled={statusBusy}
                            onChange={(event) => void handleStatusChange(org, event.target.value)}
                            aria-label={`Status for ${org.name}`}
                            className="border border-input rounded-lg px-2 py-1.5 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                          >
                            {ORGANIZATION_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          {statusBusy && (
                            <Loader2
                              className="w-4 h-4 animate-spin text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      ) : (
                        <span
                          className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                            STATUS_BADGE_STYLES[org.status] ??
                            "bg-muted text-muted-foreground"
                          }`}
                        >
                          {org.status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                      {org.approvedBy ? (
                        <>
                          <p className="text-foreground">{org.approvedBy}</p>
                          <p className="text-xs mt-0.5">{formatDateOnly(org.approvedAt)}</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditForm(org)}
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit modal */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="organization-form-title"
            className="w-full max-w-2xl rounded-xl border border-border bg-card shadow-xl my-4"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 id="organization-form-title" className="text-lg font-semibold text-foreground">
                {editingId !== null ? "Edit Organization" : "New Organization"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-50"
                aria-label="Close form"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="org-name" className="block text-sm font-medium text-foreground mb-1">
                    Organization name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-name"
                    type="text"
                    required
                    maxLength={150}
                    value={form.name}
                    onChange={(event) => updateFormField("name", event.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label htmlFor="org-acronym" className="block text-sm font-medium text-foreground mb-1">
                    Acronym
                  </label>
                  <input
                    id="org-acronym"
                    type="text"
                    maxLength={30}
                    value={form.acronym}
                    onChange={(event) => updateFormField("acronym", event.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="org-address" className="block text-sm font-medium text-foreground mb-1">
                  Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="org-address"
                  type="text"
                  required
                  maxLength={250}
                  value={form.address}
                  onChange={(event) => updateFormField("address", event.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="org-contact-email" className="block text-sm font-medium text-foreground mb-1">
                    Contact email <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-contact-email"
                    type="email"
                    required
                    maxLength={100}
                    value={form.contactEmail}
                    onChange={(event) => updateFormField("contactEmail", event.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label htmlFor="org-contact-phone" className="block text-sm font-medium text-foreground mb-1">
                    Contact phone <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-contact-phone"
                    type="text"
                    required
                    maxLength={20}
                    value={form.contactPhone}
                    onChange={(event) => updateFormField("contactPhone", event.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="org-description" className="block text-sm font-medium text-foreground mb-1">
                  Description
                </label>
                <textarea
                  id="org-description"
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) => updateFormField("description", event.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="org-logo" className="block text-sm font-medium text-foreground mb-1">
                    Logo URL
                  </label>
                  <input
                    id="org-logo"
                    type="url"
                    maxLength={500}
                    value={form.logoUrl}
                    onChange={(event) => updateFormField("logoUrl", event.target.value)}
                    placeholder="https://example.com/logo.png"
                    className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                {canManageAll && editingId === null && (
                  <div>
                    <label htmlFor="org-initial-status" className="block text-sm font-medium text-foreground mb-1">
                      Initial status
                    </label>
                    <select
                      id="org-initial-status"
                      value={form.status}
                      onChange={(event) => updateFormField("status", event.target.value)}
                      className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {ORGANIZATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {editingId !== null ? "Save Changes" : "Create Organization"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
