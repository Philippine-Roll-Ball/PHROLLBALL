import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Loader2, Pencil, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteEventRegistration,
  listContentEvents,
  listContentOptions,
  listEventRegistrations,
  updateEventRegistrationStatus,
  type EventRegistration,
} from "@/services/contentService";
import { formatDateTimeValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, StatusBadge, inputClass, labelClass } from "./shared";

export function RegistrationsManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<EventRegistration | null>(null);
  const [editStatusID, setEditStatusID] = useState("");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["content-events", "filter-options"],
    queryFn: () => listContentEvents({ page: 1, pageSize: 100 }),
  });
  const statusesQuery = useQuery({
    queryKey: ["content-options", "EventRegistrationStatus"],
    queryFn: () => listContentOptions("EventRegistrationStatus"),
  });
  const registrationsQuery = useQuery({
    queryKey: ["event-registrations", { appliedSearch, eventFilter, statusFilter }],
    queryFn: () =>
      listEventRegistrations({
        search: appliedSearch || undefined,
        eventId: eventFilter ? Number(eventFilter) : undefined,
        statusOptionId: statusFilter ? Number(statusFilter) : undefined,
      }),
  });

  const events = eventsQuery.data?.items ?? [];
  const statusOptions = statusesQuery.data ?? [];
  const registrations = registrationsQuery.data ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["event-registrations"] });

  const updateMutation = useMutation({
    mutationFn: ({ id, statusOptionID, remarks }: { id: number; statusOptionID: number | null; remarks: string | null }) =>
      updateEventRegistrationStatus(id, { statusOptionID, reviewRemarks: remarks }),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteEventRegistration(id) });

  const openRegistration = (registration: EventRegistration) => {
    setSelected(registration);
    setEditStatusID(registration.statusOptionID != null ? String(registration.statusOptionID) : "");
    setReviewRemarks(registration.reviewRemarks ?? "");
    setModalError(null);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setModalError(null);
    try {
      await updateMutation.mutateAsync({
        id: selected.registrationID,
        statusOptionID: editStatusID ? Number(editStatusID) : null,
        remarks: reviewRemarks.trim() || null,
      });
      setSelected(null);
      setSuccessMessage(`Registration for ${selected.organizationName} was updated.`);
      await refresh();
    } catch (error) {
      setModalError(getApiErrorMessage(error, "Unable to update the registration."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (registration: EventRegistration) => {
    if (!window.confirm(`Remove ${registration.organizationName} from ${registration.eventTitle}?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(registration.registrationID);
      setSelected(null);
      setSuccessMessage("Registration removed.");
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to remove the registration."));
    }
  };

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedSearch(searchInput.trim());
        }}
        className="grid gap-3 sm:grid-cols-4"
      >
        <div>
          <label htmlFor="registration-search" className={labelClass}>Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="registration-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Organization, event, notes"
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>
        <div>
          <label htmlFor="registration-event-filter" className={labelClass}>Event</label>
          <select id="registration-event-filter" value={eventFilter} onChange={(event) => setEventFilter(event.target.value)} className={inputClass}>
            <option value="">All events</option>
            {events.map((item) => (
              <option key={item.eventID} value={item.eventID}>{item.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="registration-status-filter" className={labelClass}>Status</label>
          <select id="registration-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass}>
            <option value="">All statuses</option>
            {statusOptions.map((status) => (
              <option key={status.optionID} value={status.optionID}>{status.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" size="sm">Apply</Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setAppliedSearch("");
              setEventFilter("");
              setStatusFilter("");
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" /> Clear
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void registrationsQuery.refetch()} disabled={registrationsQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${registrationsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          </Button>
        </div>
      </form>

      {registrationsQuery.isLoading ? (
        <LoadingPanel label="Loading event registrations..." />
      ) : registrationsQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(registrationsQuery.error, "Unable to load event registrations.")} onRetry={() => void registrationsQuery.refetch()} />
      ) : registrations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No event registrations found</p>
          <p className="mt-1 text-sm text-muted-foreground">Organization registrations will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[1000px] table-auto">
            <caption className="sr-only">Event registrations</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Event</th>
                <th scope="col" className="px-4 py-3 font-medium">Organization</th>
                <th scope="col" className="px-4 py-3 font-medium">Players</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Registered</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((registration) => (
                <tr key={registration.registrationID} className="border-t hover:bg-muted/40">
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-foreground">{registration.eventTitle}</p>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-foreground">{registration.organizationName}</td>
                  <td className="max-w-xs px-4 py-3 align-top text-sm text-muted-foreground">
                    {registration.players.length > 0
                      ? registration.players.map((player) => player.fullName).join(", ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <StatusBadge status={registration.statusName} />
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                    {formatDateTimeValue(registration.registeredAt)}
                  </td>
                  <td className="px-4 py-3 align-top text-right">
                    <Button type="button" variant="outline" size="sm" onClick={() => openRegistration(registration)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <Modal title={`Registration: ${selected.organizationName}`} onClose={() => !saving && setSelected(null)}>
          <div className="space-y-5">
            {modalError && <InlineAlert type="error">{modalError}</InlineAlert>}
            <dl className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Event</dt>
                <dd className="mt-0.5 text-sm text-foreground">{selected.eventTitle}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Organization</dt>
                <dd className="mt-0.5 text-sm text-foreground">{selected.organizationName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Registered by</dt>
                <dd className="mt-0.5 text-sm text-foreground">{selected.registeredBy ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Registered at</dt>
                <dd className="mt-0.5 text-sm text-foreground">{formatDateTimeValue(selected.registeredAt)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Players</dt>
                <dd className="mt-0.5 text-sm text-foreground">
                  {selected.players.length > 0
                    ? selected.players.map((player) => `${player.fullName}${player.playerNumber ? ` (${player.playerNumber})` : ""}`).join(", ")
                    : "No players selected"}
                </dd>
              </div>
              {selected.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Organization notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-sm text-foreground">{selected.notes}</dd>
                </div>
              )}
            </dl>

            <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
              <div>
                <label htmlFor="registration-status" className={labelClass}>Status</label>
                <select id="registration-status" value={editStatusID} onChange={(event) => setEditStatusID(event.target.value)} className={inputClass}>
                  <option value="">Uncategorized</option>
                  {statusOptions.map((status) => (
                    <option key={status.optionID} value={status.optionID}>{status.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="registration-remarks" className={labelClass}>Review remarks</label>
                <textarea
                  id="registration-remarks"
                  rows={3}
                  maxLength={1000}
                  value={reviewRemarks}
                  onChange={(event) => setReviewRemarks(event.target.value)}
                  className={`${inputClass} resize-y`}
                />
              </div>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button type="button" variant="outline" onClick={() => void handleDelete(selected)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove registration
                </Button>
                <div className="flex gap-3">
                  <Button type="button" variant="outline" onClick={() => setSelected(null)} disabled={saving}>Cancel</Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
