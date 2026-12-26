import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListTree, Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createContentOption,
  deleteContentOption,
  getContentMeta,
  listContentOptions,
  updateContentOption,
  type ContentOption,
  type ContentOptionPayload,
} from "@/services/contentService";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

type OptionFormState = {
  scope: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  sortOrder: string;
  isActive: boolean;
};

const EMPTY_FORM: OptionFormState = {
  scope: "",
  name: "",
  slug: "",
  description: "",
  color: "",
  sortOrder: "0",
  isActive: true,
};

export function OptionsManager() {
  const queryClient = useQueryClient();
  const [scopeFilter, setScopeFilter] = useState("");
  const [form, setForm] = useState<OptionFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const optionsQuery = useQuery({
    queryKey: ["content-options", scopeFilter || "all"],
    queryFn: () => listContentOptions(scopeFilter || undefined),
  });

  const scopes = metaQuery.data?.optionScopes ?? [];
  const options = optionsQuery.data ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-options"] });

  const createMutation = useMutation({ mutationFn: (payload: ContentOptionPayload) => createContentOption(payload) });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ContentOptionPayload }) => updateContentOption(id, payload),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentOption(id) });

  const scopeLabel = (scope: string) => scopes.find((item) => item.value === scope)?.label ?? scope;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, scope: scopeFilter || scopes[0]?.value || "" });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEdit = (option: ContentOption) => {
    setEditingId(option.optionID);
    setForm({
      scope: option.scope,
      name: option.name,
      slug: option.slug,
      description: option.description ?? "",
      color: option.color ?? "",
      sortOrder: String(option.sortOrder),
      isActive: option.isActive,
    });
    setFormError(null);
    setSuccessMessage(null);
  };

  const updateField = <K extends keyof OptionFormState>(field: K, value: OptionFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    if (!form.scope || !form.name.trim()) {
      setFormError("Scope and name are required.");
      return;
    }

    const payload: ContentOptionPayload = {
      scope: form.scope,
      name: form.name.trim(),
      slug: form.slug.trim() || null,
      description: form.description.trim() || null,
      color: form.color.trim() || null,
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
    };

    setSaving(true);
    setFormError(null);
    setActionError(null);
    try {
      if (editingId !== null) {
        await updateMutation.mutateAsync({ id: editingId, payload });
        setSuccessMessage(`"${payload.name}" was updated.`);
      } else {
        await createMutation.mutateAsync(payload);
        setSuccessMessage(`"${payload.name}" was created.`);
      }
      setForm(null);
      setEditingId(null);
      await refresh();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to save the option."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (option: ContentOption) => {
    if (!window.confirm(`Delete "${option.name}"? Content using it will become uncategorized.`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(option.optionID);
      setSuccessMessage(`"${option.name}" was deleted.`);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the option."));
    }
  };

  return (
    <div className="space-y-5">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <label htmlFor="option-scope-filter" className={labelClass}>Scope</label>
          <select id="option-scope-filter" value={scopeFilter} onChange={(event) => setScopeFilter(event.target.value)} className={inputClass}>
            <option value="">All scopes</option>
            {scopes.map((scope) => (
              <option key={scope.value} value={scope.value}>{scope.label}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void optionsQuery.refetch()} disabled={optionsQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${optionsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
          </Button>
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New Option
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Administrators control all categories and workflow statuses here. Content forms load these options from the API.
      </p>

      {optionsQuery.isLoading ? (
        <LoadingPanel label="Loading options..." />
      ) : optionsQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(optionsQuery.error, "Unable to load options.")} onRetry={() => void optionsQuery.refetch()} />
      ) : options.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ListTree className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No options found</p>
          <p className="mt-1 text-sm text-muted-foreground">Create categories and statuses for the content forms.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[900px] table-auto">
            <caption className="sr-only">Managed content options</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Scope</th>
                <th scope="col" className="px-4 py-3 font-medium">Name</th>
                <th scope="col" className="px-4 py-3 font-medium">Slug</th>
                <th scope="col" className="px-4 py-3 font-medium">Order</th>
                <th scope="col" className="px-4 py-3 font-medium">Active</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {options.map((option) => (
                <tr key={option.optionID} className="border-t hover:bg-muted/40">
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{scopeLabel(option.scope)}</td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full border border-border"
                        style={{ backgroundColor: option.color?.startsWith("#") ? option.color : undefined }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium text-foreground">{option.name}</p>
                        {option.description && <p className="text-xs text-muted-foreground">{option.description}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{option.slug}</td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{option.sortOrder}</td>
                  <td className="px-4 py-3 align-top text-sm text-foreground">{option.isActive ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 align-top text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => openEdit(option)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => void handleDelete(option)} className="text-destructive hover:text-destructive">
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
        <Modal title={editingId !== null ? "Edit Content Option" : "New Content Option"} onClose={() => !saving && setForm(null)}>
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <InlineAlert type="error">{formError}</InlineAlert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="option-scope" className={labelClass}>Scope <span className="text-destructive">*</span></label>
                <select id="option-scope" value={form.scope} onChange={(event) => updateField("scope", event.target.value)} className={inputClass}>
                  {scopes.map((scope) => (
                    <option key={scope.value} value={scope.value}>{scope.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="option-name" className={labelClass}>Name <span className="text-destructive">*</span></label>
                <input id="option-name" type="text" required maxLength={100} value={form.name} onChange={(event) => updateField("name", event.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="option-slug" className={labelClass}>Slug</label>
                <input id="option-slug" type="text" maxLength={100} value={form.slug} onChange={(event) => updateField("slug", event.target.value)} placeholder="Generated from name if left blank" className={inputClass} />
              </div>
              <div>
                <label htmlFor="option-color" className={labelClass}>Color</label>
                <input id="option-color" type="text" maxLength={20} value={form.color} onChange={(event) => updateField("color", event.target.value)} placeholder="#1d4ed8" className={inputClass} />
              </div>
            </div>
            <div>
              <label htmlFor="option-description" className={labelClass}>Description</label>
              <textarea id="option-description" rows={2} maxLength={500} value={form.description} onChange={(event) => updateField("description", event.target.value)} className={`${inputClass} resize-y`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="option-order" className={labelClass}>Sort order</label>
                <input id="option-order" type="number" value={form.sortOrder} onChange={(event) => updateField("sortOrder", event.target.value)} className={inputClass} />
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-border p-3 sm:mt-6">
                <input id="option-active" type="checkbox" checked={form.isActive} onChange={(event) => updateField("isActive", event.target.checked)} className="mt-1 h-4 w-4" />
                <label htmlFor="option-active" className="text-sm text-foreground">Active (available in forms and filters)</label>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editingId !== null ? "Save Changes" : "Create Option"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
