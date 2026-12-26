import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Newspaper, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createContentNews,
  deleteContentNews,
  getContentMeta,
  listContentNews,
  listContentOptions,
  updateContentNews,
  updateContentNewsStatus,
  uploadContentImage,
  type NewsAdmin,
  type NewsPayload,
} from "@/services/contentService";
import { formatDateTimeValue, fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

const PAGE_SIZE = 20;

type NewsFormState = {
  headline: string;
  excerpt: string;
  body: string;
  imageUrl: string;
  categoryID: string;
  status: string;
  publishedAt: string;
  author: string;
  isFeatured: boolean;
};

const EMPTY_FORM: NewsFormState = {
  headline: "",
  excerpt: "",
  body: "",
  imageUrl: "",
  categoryID: "",
  status: "Draft",
  publishedAt: "",
  author: "",
  isFeatured: false,
};

function formFromNews(item: NewsAdmin): NewsFormState {
  return {
    headline: item.headline ?? "",
    excerpt: item.excerpt ?? "",
    body: item.body ?? "",
    imageUrl: item.imageUrl ?? "",
    categoryID: item.categoryID != null ? String(item.categoryID) : "",
    status: item.status ?? "Draft",
    publishedAt: toDateTimeLocalValue(item.publishedAt),
    author: item.author ?? "",
    isFeatured: item.isFeatured,
  };
}

export function NewsManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const [form, setForm] = useState<NewsFormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const categoriesQuery = useQuery({
    queryKey: ["content-options", "NewsCategory"],
    queryFn: () => listContentOptions("NewsCategory"),
  });
  const newsQuery = useQuery({
    queryKey: ["content-news", { appliedSearch, statusFilter, categoryFilter, page }],
    queryFn: () =>
      listContentNews({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        categoryId: categoryFilter ? Number(categoryFilter) : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const statuses = metaQuery.data?.statuses ?? ["Draft", "Published", "Archived"];
  const categories = categoriesQuery.data ?? [];
  const items = newsQuery.data?.items ?? [];
  const total = newsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-news"] });

  const createMutation = useMutation({ mutationFn: (payload: NewsPayload) => createContentNews(payload) });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: NewsPayload }) => updateContentNews(id, payload),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateContentNewsStatus(id, status),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentNews(id) });

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, status: statuses[0] ?? "Draft" });
    setFormError(null);
    setSuccessMessage(null);
  };

  const openEdit = (item: NewsAdmin) => {
    setEditingId(item.id);
    setForm(formFromNews(item));
    setFormError(null);
    setSuccessMessage(null);
  };

  const updateField = <K extends keyof NewsFormState>(field: K, value: NewsFormState[K]) => {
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

    const headline = form.headline.trim();
    const body = form.body.trim();
    if (!headline || !body) {
      setFormError("Headline and body are required.");
      return;
    }

    const payload: NewsPayload = {
      headline,
      excerpt: form.excerpt.trim() || null,
      body,
      imageUrl: form.imageUrl.trim() || null,
      categoryID: form.categoryID ? Number(form.categoryID) : null,
      status: form.status,
      publishedAt: fromDateTimeLocalValue(form.publishedAt),
      author: form.author.trim() || null,
      isFeatured: form.isFeatured,
    };

    setSaving(true);
    setFormError(null);
    setActionError(null);
    try {
      if (editingId !== null) {
        await updateMutation.mutateAsync({ id: editingId, payload });
        setSuccessMessage(`"${headline}" was updated.`);
      } else {
        await createMutation.mutateAsync(payload);
        setSuccessMessage(`"${headline}" was created.`);
      }
      setForm(null);
      setEditingId(null);
      await refresh();
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to save the news item."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (item: NewsAdmin, nextStatus: string) => {
    if (nextStatus === item.status) return;
    setActionError(null);
    setSuccessMessage(null);
    setStatusBusyId(item.id);
    try {
      await statusMutation.mutateAsync({ id: item.id, status: nextStatus });
      setSuccessMessage(`"${item.headline}" status changed to ${nextStatus}.`);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update news status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (item: NewsAdmin) => {
    if (!window.confirm(`Delete "${item.headline}"?`)) return;
    setActionError(null);
    setSuccessMessage(null);
    try {
      await deleteMutation.mutateAsync(item.id);
      setSuccessMessage(`"${item.headline}" was deleted.`);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the news item."));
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
            <label htmlFor="news-search" className={labelClass}>Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="news-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search headlines, body, authors"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="news-status-filter" className={labelClass}>Status</label>
            <select
              id="news-status-filter"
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
            <label htmlFor="news-category-filter" className={labelClass}>Category</label>
            <select
              id="news-category-filter"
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
            <Button type="button" variant="ghost" size="sm" onClick={() => void newsQuery.refetch()} disabled={newsQuery.isFetching}>
              <RefreshCw className={`h-4 w-4 ${newsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
            </Button>
          </div>
        </form>

        <Button type="button" onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" /> New News
        </Button>
      </div>

      {newsQuery.isLoading ? (
        <LoadingPanel label="Loading news..." />
      ) : newsQuery.isError ? (
        <ErrorPanel
          message={getApiErrorMessage(newsQuery.error, "Unable to load news.")}
          onRetry={() => void newsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Newspaper className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No news found</p>
          <p className="mt-1 text-sm text-muted-foreground">Create a news item or adjust the filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[980px] table-auto">
            <caption className="sr-only">Managed news items</caption>
            <thead>
              <tr className="bg-muted/50 text-left text-sm">
                <th scope="col" className="px-4 py-3 font-medium">Headline</th>
                <th scope="col" className="px-4 py-3 font-medium">Category</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Published</th>
                <th scope="col" className="px-4 py-3 font-medium">Author</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t hover:bg-muted/40">
                  <td className="max-w-md px-4 py-3 align-top">
                    <p className="font-medium text-foreground">{item.headline}</p>
                    {item.excerpt && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.excerpt}</p>}
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{item.categoryName ?? "Uncategorized"}</td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`news-status-${item.id}`} className="sr-only">Status for {item.headline}</label>
                      <select
                        id={`news-status-${item.id}`}
                        value={item.status}
                        disabled={statusBusyId === item.id}
                        onChange={(event) => void handleStatusChange(item, event.target.value)}
                        className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                      {statusBusyId === item.id && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                    {item.publishedAt ? formatDateTimeValue(item.publishedAt) : "Not published"}
                  </td>
                  <td className="px-4 py-3 align-top text-sm text-muted-foreground">{item.author ?? "—"}</td>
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
          <span>Page {page} of {totalPages} ({total} news items)</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {form && (
        <Modal title={editingId !== null ? "Edit News" : "New News"} onClose={() => !saving && setForm(null)} maxWidth="max-w-3xl">
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {formError && <InlineAlert type="error">{formError}</InlineAlert>}

            <div>
              <label htmlFor="news-headline" className={labelClass}>Headline <span className="text-destructive">*</span></label>
              <input
                id="news-headline"
                type="text"
                required
                maxLength={200}
                value={form.headline}
                onChange={(event) => updateField("headline", event.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="news-category" className={labelClass}>Category</label>
                <select
                  id="news-category"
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
                <label htmlFor="news-status" className={labelClass}>Status</label>
                <select
                  id="news-status"
                  value={form.status}
                  onChange={(event) => updateField("status", event.target.value)}
                  className={inputClass}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="news-published-at" className={labelClass}>Publish date</label>
                <input
                  id="news-published-at"
                  type="datetime-local"
                  value={form.publishedAt}
                  onChange={(event) => updateField("publishedAt", event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="news-excerpt" className={labelClass}>Excerpt</label>
              <textarea
                id="news-excerpt"
                rows={2}
                maxLength={500}
                value={form.excerpt}
                onChange={(event) => updateField("excerpt", event.target.value)}
                className={`${inputClass} resize-y`}
              />
            </div>

            <div>
              <label htmlFor="news-body" className={labelClass}>Body <span className="text-destructive">*</span></label>
              <textarea
                id="news-body"
                rows={8}
                required
                maxLength={9999}
                value={form.body}
                onChange={(event) => updateField("body", event.target.value)}
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="news-image-url" className={labelClass}>Cover image URL</label>
                <input
                  id="news-image-url"
                  type="text"
                  maxLength={500}
                  value={form.imageUrl}
                  onChange={(event) => updateField("imageUrl", event.target.value)}
                  className={inputClass}
                />
                <div className="mt-2">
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
                  <img src={form.imageUrl} alt="News cover preview" className="mt-3 h-24 w-full rounded-lg border border-border object-cover" />
                )}
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="news-author" className={labelClass}>Author</label>
                  <input
                    id="news-author"
                    type="text"
                    maxLength={128}
                    value={form.author}
                    onChange={(event) => updateField("author", event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-border p-3">
                  <input
                    id="news-featured"
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(event) => updateField("isFeatured", event.target.checked)}
                    className="mt-1 h-4 w-4"
                  />
                  <label htmlFor="news-featured" className="text-sm text-foreground">Feature this story</label>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving || uploadingImage}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editingId !== null ? "Save Changes" : "Create News"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
