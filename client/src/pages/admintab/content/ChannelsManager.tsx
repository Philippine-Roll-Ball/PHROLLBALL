import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Contact, Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createContentContactChannel,
  deleteContentContactChannel,
  getContentMeta,
  listContentContactChannels,
  updateContentContactChannel,
  updateContentContactChannelStatus,
  type ContactChannelAdmin,
  type ContactChannelPayload,
} from "@/services/contentService";
import { ContentIcon } from "@/lib/contentIcons";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

type ChannelFormState = {
  label: string;
  value: string;
  link: string;
  icon: string;
  displayType: string;
  sortOrder: string;
  status: string;
};

const EMPTY_FORM: ChannelFormState = {
  label: "",
  value: "",
  link: "",
  icon: "mail",
  displayType: "Card",
  sortOrder: "0",
  status: "Draft",
};

function formFromChannel(channel: ContactChannelAdmin): ChannelFormState {
  return {
    label: channel.label,
    value: channel.value,
    link: channel.link ?? "",
    icon: channel.icon ?? "",
    displayType: channel.displayType,
    sortOrder: String(channel.sortOrder),
    status: channel.status,
  };
}

export function ChannelsManager() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ChannelFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const channelsQuery = useQuery({
    queryKey: ["content-contact-channels"],
    queryFn: listContentContactChannels,
  });

  const icons = metaQuery.data?.contactChannelIcons ?? [];
  const displayTypes = metaQuery.data?.contactChannelDisplayTypes ?? [];
  const statuses = metaQuery.data?.statuses ?? ["Draft", "Published", "Archived"];
  const channels = channelsQuery.data ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-contact-channels"] });

  const createMutation = useMutation({ mutationFn: (payload: ContactChannelPayload) => createContentContactChannel(payload) });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ContactChannelPayload }) => updateContentContactChannel(id, payload),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateContentContactChannelStatus(id, status),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentContactChannel(id) });

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      icon: icons[0]?.value ?? "",
      displayType: displayTypes[0]?.value ?? "Card",
      status: statuses[0] ?? "Draft",
    });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEdit = (channel: ContactChannelAdmin) => {
    setEditingId(channel.channelID);
    setForm(formFromChannel(channel));
    setFormError(null);
    setSuccessMessage(null);
  };

  const updateField = <K extends keyof ChannelFormState>(field: K, value: ChannelFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    if (!form.label.trim() || !form.value.trim()) {
      setFormError("Label and value are required.");
      return;
    }

    const payload: ContactChannelPayload = {
      label: form.label.trim(),
      value: form.value.trim(),
      link: form.link.trim() || null,
      icon: form.icon || null,
      displayType: form.displayType,
      sortOrder: Number(form.sortOrder) || 0,
      status: form.status,
    };

    setSaving(true);
    setFormError(null);
    setActionError(null);
    try {
      if (editingId !== null) {
        await updateMutation.mutateAsync({ id: editingId, payload });
        setSuccessMessage(`"${payload.label}" was updated.`);
      } else {
        await createMutation.mutateAsync(payload);
        setSuccessMessage(`"${payload.label}" was created.`);
      }
      setForm(null);
      setEditingId(null);
      await refresh();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to save the contact channel."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (channel: ContactChannelAdmin, nextStatus: string) => {
    if (nextStatus === channel.status) return;
    setActionError(null);
    setStatusBusyId(channel.channelID);
    try {
      await statusMutation.mutateAsync({ id: channel.channelID, status: nextStatus });
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update contact channel status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (channel: ContactChannelAdmin) => {
    if (!window.confirm(`Delete "${channel.label}"?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(channel.channelID);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the contact channel."));
    }
  };

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg text-foreground">Contact channels</h3>
          <p className="text-sm text-muted-foreground">
            Manage the contact cards and map embed shown in the public Contact section.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void channelsQuery.refetch()} disabled={channelsQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${channelsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
          </Button>
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New Channel
          </Button>
        </div>
      </div>

      {channelsQuery.isLoading ? (
        <LoadingPanel label="Loading contact channels..." />
      ) : channelsQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(channelsQuery.error, "Unable to load contact channels.")} onRetry={() => void channelsQuery.refetch()} />
      ) : channels.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Contact className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No contact channels yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add email, phone, location, or social links for the public site.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[900px] table-auto">
            <caption className="sr-only">Managed contact channels</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Channel</th>
                <th scope="col" className="px-4 py-3 font-medium">Value / link</th>
                <th scope="col" className="px-4 py-3 font-medium">Display</th>
                <th scope="col" className="px-4 py-3 font-medium">Order</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((channel) => (
                  <tr key={channel.channelID} className="border-t hover:bg-muted/40">
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center gap-2">
                        <ContentIcon name={channel.icon} className="h-4 w-4 text-primary" />
                        <span className="font-medium text-foreground">{channel.label}</span>
                      </div>
                    </td>
                    <td className="max-w-md px-4 py-3 align-top text-sm">
                      <p className="break-words text-foreground">{channel.value}</p>
                      {channel.link && <p className="mt-0.5 break-all text-xs text-muted-foreground">{channel.link}</p>}
                    </td>
                    <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                      {channel.displayType}{channel.icon ? ` · ${channel.icon}` : ""}
                    </td>
                    <td className="px-4 py-3 align-top text-sm text-muted-foreground">{channel.sortOrder}</td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`channel-status-${channel.channelID}`} className="sr-only">Status for {channel.label}</label>
                        <select
                          id={`channel-status-${channel.channelID}`}
                          value={channel.status}
                          disabled={statusBusyId === channel.channelID}
                          onChange={(event) => void handleStatusChange(channel, event.target.value)}
                          className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                        >
                          {statuses.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        {statusBusyId === channel.channelID && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEdit(channel)}>
                          <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => void handleDelete(channel)} className="text-destructive hover:text-destructive">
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

      {form && (
        <Modal title={editingId !== null ? "Edit Contact Channel" : "New Contact Channel"} onClose={() => !saving && setForm(null)}>
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <InlineAlert type="error">{formError}</InlineAlert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="channel-label" className={labelClass}>Label <span className="text-destructive">*</span></label>
                <input id="channel-label" type="text" required maxLength={100} value={form.label} onChange={(event) => updateField("label", event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="channel-icon" className={labelClass}>Icon</label>
                <select id="channel-icon" value={form.icon} onChange={(event) => updateField("icon", event.target.value)} className={inputClass}>
                  <option value="">No icon</option>
                  {icons.map((icon) => (
                    <option key={icon.value} value={icon.value}>{icon.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="channel-value" className={labelClass}>Value <span className="text-destructive">*</span></label>
              <input id="channel-value" type="text" required maxLength={500} value={form.value} onChange={(event) => updateField("value", event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="channel-link" className={labelClass}>Link</label>
              <input
                id="channel-link"
                type="text"
                maxLength={500}
                value={form.link}
                onChange={(event) => updateField("link", event.target.value)}
                placeholder="mailto:... / https://... / tel:... / map embed URL"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Use an http(s) URL, mailto:, tel:, or a root-relative path. For the Map display type, paste the map embed URL.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="channel-display-type" className={labelClass}>Display type</label>
                <select id="channel-display-type" value={form.displayType} onChange={(event) => updateField("displayType", event.target.value)} className={inputClass}>
                  {displayTypes.map((displayType) => (
                    <option key={displayType.value} value={displayType.value}>{displayType.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="channel-order" className={labelClass}>Sort order</label>
                <input id="channel-order" type="number" value={form.sortOrder} onChange={(event) => updateField("sortOrder", event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="channel-status" className={labelClass}>Status</label>
                <select id="channel-status" value={form.status} onChange={(event) => updateField("status", event.target.value)} className={inputClass}>
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editingId !== null ? "Save Changes" : "Create Channel"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
