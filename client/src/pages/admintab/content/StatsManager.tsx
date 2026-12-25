import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createContentStatistic,
  deleteContentStatistic,
  getContentMeta,
  listContentStats,
  updateContentStatistic,
  updateContentStatisticStatus,
  type PublicStatisticAdmin,
  type PublicStatisticPayload,
} from "@/services/contentService";
import { ContentIcon } from "@/lib/contentIcons";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

type StatFormState = {
  label: string;
  description: string;
  source: string;
  customValue: string;
  suffix: string;
  icon: string;
  sortOrder: string;
  status: string;
};

const EMPTY_FORM: StatFormState = {
  label: "",
  description: "",
  source: "Organizations",
  customValue: "",
  suffix: "",
  icon: "",
  sortOrder: "0",
  status: "Draft",
};

function formFromStat(stat: PublicStatisticAdmin): StatFormState {
  return {
    label: stat.label,
    description: stat.description ?? "",
    source: stat.source,
    customValue: stat.customValue ?? "",
    suffix: stat.suffix ?? "",
    icon: stat.icon ?? "",
    sortOrder: String(stat.sortOrder),
    status: stat.status,
  };
}

export function StatsManager() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<StatFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const statsQuery = useQuery({ queryKey: ["content-stats"], queryFn: listContentStats });

  const sources = metaQuery.data?.statisticSources ?? [];
  const icons = metaQuery.data?.contactChannelIcons ?? [];
  const statuses = metaQuery.data?.statuses ?? ["Draft", "Published", "Archived"];
  const stats = statsQuery.data ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-stats"] });

  const createMutation = useMutation({ mutationFn: (payload: PublicStatisticPayload) => createContentStatistic(payload) });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: PublicStatisticPayload }) => updateContentStatistic(id, payload),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateContentStatisticStatus(id, status),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentStatistic(id) });

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, source: sources[0]?.value ?? "Organizations", status: statuses[0] ?? "Draft" });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEdit = (stat: PublicStatisticAdmin) => {
    setEditingId(stat.statisticID);
    setForm(formFromStat(stat));
    setFormError(null);
    setSuccessMessage(null);
  };

  const updateField = <K extends keyof StatFormState>(field: K, value: StatFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    if (!form.label.trim()) {
      setFormError("Label is required.");
      return;
    }
    if (form.source === "Custom" && !form.customValue.trim()) {
      setFormError("A custom value is required when the source is Custom.");
      return;
    }

    const payload: PublicStatisticPayload = {
      label: form.label.trim(),
      description: form.description.trim() || null,
      source: form.source,
      customValue: form.source === "Custom" ? form.customValue.trim() : null,
      suffix: form.suffix.trim() || null,
      icon: form.icon || null,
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
      setFormError(getApiErrorMessage(error, "Unable to save the statistic."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (stat: PublicStatisticAdmin, nextStatus: string) => {
    if (nextStatus === stat.status) return;
    setActionError(null);
    setStatusBusyId(stat.statisticID);
    try {
      await statusMutation.mutateAsync({ id: stat.statisticID, status: nextStatus });
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update statistic status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (stat: PublicStatisticAdmin) => {
    if (!window.confirm(`Delete "${stat.label}"?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(stat.statisticID);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the statistic."));
    }
  };

  const selectedSource = sources.find((source) => source.value === form?.source);

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg text-foreground">Public statistics</h3>
          <p className="text-sm text-muted-foreground">
            Configure the statistic cards shown on the public website. Values are resolved live from the selected source.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void statsQuery.refetch()} disabled={statsQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${statsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
          </Button>
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New Statistic
          </Button>
        </div>
      </div>

      {statsQuery.isLoading ? (
        <LoadingPanel label="Loading statistics..." />
      ) : statsQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(statsQuery.error, "Unable to load statistics.")} onRetry={() => void statsQuery.refetch()} />
      ) : stats.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <BarChart3 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No public statistics configured</p>
          <p className="mt-1 text-sm text-muted-foreground">Add statistic cards to display them on the landing page.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[900px] table-auto">
            <caption className="sr-only">Managed public statistics</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Label</th>
                <th scope="col" className="px-4 py-3 font-medium">Source</th>
                <th scope="col" className="px-4 py-3 font-medium">Live value</th>
                <th scope="col" className="px-4 py-3 font-medium">Order</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((stat) => (
                <tr key={stat.statisticID} className="border-t hover:bg-muted/40">
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <ContentIcon name={stat.icon} className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium text-foreground">{stat.label}</p>
                        {stat.description && <p className="text-xs text-muted-foreground">{stat.description}</p>}
                      </div>
                    </div>
                  </td>
                    <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                      {stat.sourceLabel}
                      {stat.source === "Custom" && stat.customValue ? ` (${stat.customValue}${stat.suffix ?? ""})` : ""}
                    </td>
                    <td className="px-4 py-3 align-top text-sm font-semibold text-foreground">
                      {stat.resolvedValue}{stat.suffix ?? ""}
                    </td>
                    <td className="px-4 py-3 align-top text-sm text-muted-foreground">{stat.sortOrder}</td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`stat-status-${stat.statisticID}`} className="sr-only">Status for {stat.label}</label>
                        <select
                          id={`stat-status-${stat.statisticID}`}
                          value={stat.status}
                          disabled={statusBusyId === stat.statisticID}
                          onChange={(event) => void handleStatusChange(stat, event.target.value)}
                          className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                        >
                          {statuses.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        {statusBusyId === stat.statisticID && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEdit(stat)}>
                          <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => void handleDelete(stat)} className="text-destructive hover:text-destructive">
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
        <Modal title={editingId !== null ? "Edit Public Statistic" : "New Public Statistic"} onClose={() => !saving && setForm(null)}>
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <InlineAlert type="error">{formError}</InlineAlert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="stat-label" className={labelClass}>Label <span className="text-destructive">*</span></label>
                <input id="stat-label" type="text" required maxLength={100} value={form.label} onChange={(event) => updateField("label", event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="stat-source" className={labelClass}>Value source</label>
                <select id="stat-source" value={form.source} onChange={(event) => updateField("source", event.target.value)} className={inputClass}>
                  {sources.map((source) => (
                    <option key={source.value} value={source.value}>{source.label}</option>
                  ))}
                </select>
              </div>
            </div>
            {selectedSource && <p className="-mt-2 text-xs text-muted-foreground">{selectedSource.description}</p>}
            <div>
              <label htmlFor="stat-description" className={labelClass}>Description</label>
              <input id="stat-description" type="text" maxLength={250} value={form.description} onChange={(event) => updateField("description", event.target.value)} className={inputClass} />
            </div>
            {form.source === "Custom" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="stat-custom-value" className={labelClass}>Custom value <span className="text-destructive">*</span></label>
                  <input id="stat-custom-value" type="text" maxLength={50} value={form.customValue} onChange={(event) => updateField("customValue", event.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="stat-suffix" className={labelClass}>Suffix</label>
                  <input id="stat-suffix" type="text" maxLength={20} value={form.suffix} onChange={(event) => updateField("suffix", event.target.value)} placeholder="e.g. +" className={inputClass} />
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="stat-icon" className={labelClass}>Icon</label>
                <select id="stat-icon" value={form.icon} onChange={(event) => updateField("icon", event.target.value)} className={inputClass}>
                  <option value="">No icon</option>
                  {icons.map((icon) => (
                    <option key={icon.value} value={icon.value}>{icon.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stat-order" className={labelClass}>Sort order</label>
                <input id="stat-order" type="number" value={form.sortOrder} onChange={(event) => updateField("sortOrder", event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="stat-status" className={labelClass}>Status</label>
                <select id="stat-status" value={form.status} onChange={(event) => updateField("status", event.target.value)} className={inputClass}>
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
                {editingId !== null ? "Save Changes" : "Create Statistic"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
