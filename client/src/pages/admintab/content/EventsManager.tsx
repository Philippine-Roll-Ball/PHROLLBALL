import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, ImagePlus, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createContentEvent,
  deleteContentEvent,
  getContentMeta,
  listContentEvents,
  listContentOptions,
  updateContentEvent,
  updateContentEventStatus,
  uploadContentImage,
  type EventAdmin,
  type EventPayload,
} from "@/services/contentService";
import { formatDateTimeValue, fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

const PAGE_SIZE = 20;

type EventFormState = {
  title: string;
  description: string;
  categoryID: string;
  location: string;
  startDate: string;
  endDate: string;
  imageUrl: string;
  status: string;
  registrationEnabled: boolean;
  registrationDeadline: string;
  duration: string;
};

const EMPTY_FORM: EventFormState = {
  title: "",
  description: "",
  categoryID: "",
  location: "",
  startDate: "",
  endDate: "",
  imageUrl: "",
  status: "Draft",
  registrationEnabled: true,
  registrationDeadline: "",
  duration: "",
};

function formFromEvent(event: EventAdmin): EventFormState {
  return {
    title: event.title ?? "",
    description: event.description ?? "",
    categoryID: event.categoryID != null ? String(event.categoryID) : "",
    location: event.location ?? "",
    startDate: toDateTimeLocalValue(event.startDate),
    endDate: toDateTimeLocalValue(event.endDate),
    imageUrl: event.imageUrl ?? "",
    status: event.status ?? "Draft",
    registrationEnabled: event.registrationEnabled,
    registrationDeadline: toDateTimeLocalValue(event.registrationDeadline),
    duration: event.duration != null ? String(event.duration) : "",
  };
}

export function EventsManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const [form, setForm] = useState<EventFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const categoriesQuery = useQuery({
    queryKey: ["content-options", "EventCategory"],
    queryFn: () => listContentOptions("EventCategory"),
  });
  const eventsQuery = useQuery({
    queryKey: ["content-events", { appliedSearch, statusFilter, categoryFilter, page }],
    queryFn: () =>
      listContentEvents({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        categoryId: categoryFilter ? Number(categoryFilter) : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const statuses = metaQuery.data?.statuses ?? ["Draft", "Published", "Archived"];
  const categories = categoriesQuery.data ?? [];
  const events = eventsQuery.data?.items ?? [];
  const total = eventsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-events"] });

  const createMutation = useMutation({ mutationFn: (payload: EventPayload) => createContentEvent(payload) });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: EventPayload }) => updateContentEvent(id, payload),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateContentEventStatus(id, status),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentEvent(id) });

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, status: statuses[0] ?? "Draft" });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEdit = (event: EventAdmin) => {
    setEditingId(event.eventID);
    setForm(formFromEvent(event));
    setFormError(null);
    setSuccessMessage(null);
  };

  const updateField = <K extends keyof EventFormState>(field: K, value: EventFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file || !form) return;
    setUploadingImage(true);
    setFormError(null);
    try {
      const result = await uploadContentImage(file);
      updateField("imageUrl", result.url);
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to upload the image."));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    const title = form.title.trim();
    if (!title) {
      setFormError("Event title is required.");
      return;
    }

    const payload: EventPayload = {
      title,
      description: form.description.trim() || null,
      categoryID: form.categoryID ? Number(form.categoryID) : null,
      location: form.location.trim() || null,
      startDate: fromDateTimeLocalValue(form.startDate),
      endDate: fromDateTimeLocalValue(form.endDate),
      imageUrl: form.imageUrl.trim() || null,
      status: form.status,
      registrationEnabled: form.registrationEnabled,
      registrationDeadline: fromDateTimeLocalValue(form.registrationDeadline),
      duration: form.duration.trim() ? Number(form.duration) : null,
    };

    setSaving(true);
    setFormError(null);
    setActionError(null);
    try {
      if (editingId !== null) {
        await updateMutation.mutateAsync({ id: editingId, payload });
        setSuccessMessage(`"${title}" was updated.`);
      } else {
        await createMutation.mutateAsync(payload);
        setSuccessMessage(`"${title}" was created.`);
      }
      setForm(null);
      setEditingId(null);
      await refresh();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to save the event."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (item: EventAdmin, nextStatus: string) => {
    if (nextStatus === item.status) return;
    setActionError(null);
    setSuccessMessage(null);
    setStatusBusyId(item.eventID);
    try {
      await statusMutation.mutateAsync({ id: item.eventID, status: nextStatus });
      setSuccessMessage(`"${item.title}" status changed to ${nextStatus}.`);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update event status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (item: EventAdmin) => {
    if (!window.confirm(`Delete "${item.title}"? This also removes its event registrations.`)) return;
    setActionError(null);
    setSuccessMessage(null);
    try {
      await deleteMutation.mutateAsync(item.eventID);
      setSuccessMessage(`"${item.title}" was deleted.`);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the event."));
    }
  };

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setAppliedSearch(searchInput.trim());
          }}
          className="grid w-full grid-cols-1 gap-3 sm:grid-cols-4 lg:max-w-3xl"
        >
          <div className="sm:col-span-2">
            <label htmlFor="event-search" className={labelClass}>Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="event-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search events, locations, descriptions"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="event-status-filter" className={labelClass}>Status</label>
            <select
              id="event-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="event-category-filter" className={labelClass}>Category</label>
            <select
              id="event-category-filter"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.optionID} value={category.optionID}>{category.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4 flex flex-wrap gap-2">
            <Button type="submit" size="sm">Apply search</Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setAppliedSearch("");
                setStatusFilter("");
                setCategoryFilter("");
                setPage(1);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" /> Clear filters
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void eventsQuery.refetch()}
              disabled={eventsQuery.isFetching}
            >
              <RefreshCw className={`h-4 w-4 ${eventsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
            </Button>
          </div>
        </form>

        <Button type="button" onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" /> New Event
        </Button>
      </div>

      {eventsQuery.isLoading ? (
        <LoadingPanel label="Loading events..." />
      ) : eventsQuery.isError ? (
        <ErrorPanel
          message={getApiErrorMessage(eventsQuery.error, "Unable to load events.")}
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Calendar className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No events found</p>
          <p className="mt-1 text-sm text-muted-foreground">Create an event or adjust the filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[980px] table-auto">
            <caption className="sr-only">Managed events</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Event</th>
                <th scope="col" className="px-4 py-3 font-medium">Dates</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Registration</th>
                <th scope="col" className="px-4 py-3 font-medium">Updated</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((item) => (
                <tr key={item.eventID} className="border-t hover:bg-muted/40">
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.categoryName ?? "Uncategorized"} · {item.location ?? "Location TBA"}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                    <p>{item.startDate ? formatDateTimeValue(item.startDate) : "TBA"}</p>
                    {item.endDate && <p className="text-xs">to {formatDateTimeValue(item.endDate)}</p>}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`event-status-${item.eventID}`} className="sr-only">
                        Status for {item.title}
                      </label>
                      <select
                        id={`event-status-${item.eventID}`}
                        value={item.status}
                        disabled={statusBusyId === item.eventID}
                        onChange={(event) => void handleStatusChange(item, event.target.value)}
                        className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                      {statusBusyId === item.eventID && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top text-sm">
                    <p className="text-foreground">{item.registrationEnabled ? "Open" : "Closed"}</p>
                    <p className="text-xs text-muted-foreground">{item.registrationCount} registration(s)</p>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                    {formatDateTimeValue(item.updatedAt)}
                  </td>
                  <td className="px-4 py-3 align-top text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => openEdit(item)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleDelete(item)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} ({total} events)</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {form && (
        <Modal title={editingId !== null ? "Edit Event" : "New Event"} onClose={() => !saving && setForm(null)} maxWidth="max-w-3xl">
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <InlineAlert type="error">{formError}</InlineAlert>}

            <div>
              <label htmlFor="event-title" className={labelClass}>Title <span className="text-destructive">*</span></label>
              <input
                id="event-title"
                type="text"
                required
                maxLength={200}
                value={form.title}
                onChange={(event) => updateField("title", event.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-category" className={labelClass}>Category</label>
                <select
                  id="event-category"
                  value={form.categoryID}
                  onChange={(event) => updateField("categoryID", event.target.value)}
                  className={inputClass}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((category) => (
                    <option key={category.optionID} value={category.optionID}>
                      {category.name}{category.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="event-status" className={labelClass}>Status</label>
                <select
                  id="event-status"
                  value={form.status}
                  onChange={(event) => updateField("status", event.target.value)}
                  className={inputClass}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-start" className={labelClass}>Start date &amp; time</label>
                <input
                  id="event-start"
                  type="datetime-local"
                  value={form.startDate}
                  onChange={(event) => updateField("startDate", event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="event-end" className={labelClass}>End date &amp; time</label>
                <input
                  id="event-end"
                  type="datetime-local"
                  value={form.endDate}
                  onChange={(event) => updateField("endDate", event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-location" className={labelClass}>Location</label>
                <input
                  id="event-location"
                  type="text"
                  maxLength={250}
                  value={form.location}
                  onChange={(event) => updateField("location", event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="event-duration" className={labelClass}>Duration (days, optional)</label>
                <input
                  id="event-duration"
                  type="number"
                  min={0}
                  value={form.duration}
                  onChange={(event) => updateField("duration", event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="event-description" className={labelClass}>Description</label>
              <textarea
                id="event-description"
                rows={4}
                maxLength={4000}
                value={form.description}
                onChange={(event) => updateField("description", event.target.value)}
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-image-url" className={labelClass}>Cover image URL</label>
                <input
                  id="event-image-url"
                  type="text"
                  maxLength={500}
                  value={form.imageUrl}
                  onChange={(event) => updateField("imageUrl", event.target.value)}
                  placeholder="https://... or /content/..."
                  className={inputClass}
                />
                <div className="mt-2 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm hover:bg-muted">
                    {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
                    {uploadingImage ? "Uploading..." : "Upload image"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      disabled={uploadingImage}
                      onChange={(event) => void handleImageUpload(event.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
                {form.imageUrl && (
                  <img src={form.imageUrl} alt="Event cover preview" className="mt-3 h-24 w-full rounded-lg border border-border object-cover" />
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-2 rounded-lg border border-border p-3">
                  <input
                    id="event-registration-enabled"
                    type="checkbox"
                    checked={form.registrationEnabled}
                    onChange={(event) => updateField("registrationEnabled", event.target.checked)}
                    className="mt-1 h-4 w-4"
                  />
                  <label htmlFor="event-registration-enabled" className="text-sm text-foreground">
                    Allow organization registration
                  </label>
                </div>
                <div>
                  <label htmlFor="event-registration-deadline" className={labelClass}>Registration deadline</label>
                  <input
                    id="event-registration-deadline"
                    type="datetime-local"
                    value={form.registrationDeadline}
                    onChange={(event) => updateField("registrationDeadline", event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving || uploadingImage}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editingId !== null ? "Save Changes" : "Create Event"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
