import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, Loader2, Mail, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteContactInquiry,
  listContactInquiries,
  listContentOptions,
  updateContactInquiry,
  type ContactInquiryAdmin,
} from "@/services/contentService";
import { formatDateTimeValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, StatusBadge, inputClass, labelClass } from "./shared";

const PAGE_SIZE = 20;

export function InquiriesManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<ContactInquiryAdmin | null>(null);
  const [editStatusID, setEditStatusID] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const statusesQuery = useQuery({
    queryKey: ["content-options", "InquiryStatus"],
    queryFn: () => listContentOptions("InquiryStatus"),
  });
  const inquiriesQuery = useQuery({
    queryKey: ["content-inquiries", { appliedSearch, statusFilter, page }],
    queryFn: () =>
      listContactInquiries({
        search: appliedSearch || undefined,
        statusOptionId: statusFilter ? Number(statusFilter) : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const statusOptions = statusesQuery.data ?? [];
  const data = inquiriesQuery.data;
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const statusCounts = data?.statusCounts ?? [];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-inquiries"] });

  const updateMutation = useMutation({
    mutationFn: ({ id, statusOptionID, notes }: { id: number; statusOptionID?: number | null; notes?: string | null }) =>
      updateContactInquiry(id, { statusOptionID, adminNotes: notes }),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContactInquiry(id) });

  const openInquiry = (inquiry: ContactInquiryAdmin) => {
    setSelected(inquiry);
    setEditStatusID(inquiry.statusOptionID != null ? String(inquiry.statusOptionID) : "");
    setAdminNotes(inquiry.adminNotes ?? "");
    setModalError(null);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setModalError(null);
    try {
      await updateMutation.mutateAsync({
        id: selected.inquiryID,
        statusOptionID: editStatusID ? Number(editStatusID) : null,
        notes: adminNotes.trim() || null,
      });
      setSelected(null);
      setSuccessMessage(`Inquiry from ${selected.name} was updated.`);
      await refresh();
    } catch (error) {
      setModalError(getApiErrorMessage(error, "Unable to update the inquiry."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (inquiry: ContactInquiryAdmin) => {
    if (!window.confirm(`Delete the inquiry from ${inquiry.name}?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(inquiry.inquiryID);
      setSelected(null);
      setSuccessMessage("Inquiry deleted.");
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the inquiry."));
    }
  };

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("");
            setPage(1);
          }}
          className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
            statusFilter === ""
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/40"
          }`}
        >
          All ({statusCounts.reduce((sum, item) => sum + item.count, 0)})
        </button>
        {statusCounts.map((status) => (
          <button
            key={status.optionID ?? "uncategorized"}
            type="button"
            disabled={status.optionID == null}
            onClick={() => {
              if (status.optionID == null) return;
              setStatusFilter(String(status.optionID));
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-default ${
              statusFilter === String(status.optionID)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40"
            }`}
          >
            {status.label} ({status.count})
          </button>
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setAppliedSearch(searchInput.trim());
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="inquiry-search" className={labelClass}>Search inquiries</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="inquiry-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, email, subject, message"
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm">Apply search</Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setAppliedSearch("");
              setStatusFilter("");
              setPage(1);
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" /> Clear
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void inquiriesQuery.refetch()} disabled={inquiriesQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${inquiriesQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
          </Button>
        </div>
      </form>

      {inquiriesQuery.isLoading ? (
        <LoadingPanel label="Loading inquiries..." />
      ) : inquiriesQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(inquiriesQuery.error, "Unable to load inquiries.")} onRetry={() => void inquiriesQuery.refetch()} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Inbox className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No inquiries found</p>
          <p className="mt-1 text-sm text-muted-foreground">Messages submitted through the contact form will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[900px] table-auto">
            <caption className="sr-only">Contact inquiries</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">From</th>
                <th scope="col" className="px-4 py-3 font-medium">Subject</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Received</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((inquiry) => (
                <tr key={inquiry.inquiryID} className="border-t hover:bg-muted/40">
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-foreground">{inquiry.name}</p>
                    <p className="text-xs text-muted-foreground">{inquiry.email}</p>
                  </td>
                  <td className="max-w-md px-4 py-3 align-top">
                    <p className="font-medium text-foreground">{inquiry.subject}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{inquiry.message}</p>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <StatusBadge status={inquiry.statusName} />
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{formatDateTimeValue(inquiry.createdAt)}</td>
                  <td className="px-4 py-3 align-top text-right">
                    <Button type="button" variant="outline" size="sm" onClick={() => openInquiry(inquiry)}>
                      <Mail className="h-4 w-4" aria-hidden="true" /> View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} ({total} inquiries)</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {selected && (
        <Modal title={`Inquiry from ${selected.name}`} onClose={() => !saving && setSelected(null)} maxWidth="max-w-2xl">
          <div className="space-y-5">
            {modalError && <InlineAlert type="error">{modalError}</InlineAlert>}

            <dl className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email</dt>
                <dd className="mt-0.5 text-sm text-foreground break-all">
                  <a href={`mailto:${selected.email}`} className="text-primary hover:underline">{selected.email}</a>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Phone</dt>
                <dd className="mt-0.5 text-sm text-foreground">{selected.phone ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Subject</dt>
                <dd className="mt-0.5 text-sm font-medium text-foreground">{selected.subject}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Message</dt>
                <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{selected.message}</dd>
              </div>
              <div className="sm:col-span-2 text-xs text-muted-foreground">
                Received {formatDateTimeValue(selected.createdAt)}
                {selected.handledBy ? ` · Last handled by ${selected.handledBy}` : ""}
              </div>
            </dl>

            <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
              <div>
                <label htmlFor="inquiry-status" className={labelClass}>Status</label>
                <select id="inquiry-status" value={editStatusID} onChange={(event) => setEditStatusID(event.target.value)} className={inputClass}>
                  <option value="">Uncategorized</option>
                  {statusOptions.map((status) => (
                    <option key={status.optionID} value={status.optionID}>{status.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inquiry-notes" className={labelClass}>Admin notes</label>
                <textarea
                  id="inquiry-notes"
                  rows={4}
                  maxLength={2000}
                  value={adminNotes}
                  onChange={(event) => setAdminNotes(event.target.value)}
                  className={`${inputClass} resize-y`}
                />
              </div>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleDelete(selected)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete inquiry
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
