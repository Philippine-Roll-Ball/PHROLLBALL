import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image as ImageIcon, Loader2, Pencil, RefreshCw, Search, Trash2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteContentGalleryImage,
  getContentMeta,
  listContentGallery,
  listContentOptions,
  updateContentGalleryImage,
  updateContentGalleryStatus,
  uploadContentGalleryImage,
  type GalleryItem,
  type GalleryUpdatePayload,
} from "@/services/contentService";
import { formatDateTimeValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, inputClass, labelClass } from "./shared";

type GalleryEditForm = {
  title: string;
  caption: string;
  altText: string;
  imageUrl: string;
  categoryID: string;
  status: string;
  sortOrder: string;
};

export function GalleryManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [files, setFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadAltText, setUploadAltText] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadCategoryID, setUploadCategoryID] = useState("");
  const [uploadStatus, setUploadStatus] = useState("Published");
  const [uploadSortOrder, setUploadSortOrder] = useState("0");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  const [editItem, setEditItem] = useState<GalleryItem | null>(null);
  const [editForm, setEditForm] = useState<GalleryEditForm | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);

  const metaQuery = useQuery({ queryKey: ["content-meta"], queryFn: getContentMeta });
  const categoriesQuery = useQuery({
    queryKey: ["content-options", "GalleryCategory"],
    queryFn: () => listContentOptions("GalleryCategory"),
  });
  const galleryQuery = useQuery({
    queryKey: ["content-gallery", { appliedSearch, statusFilter, categoryFilter }],
    queryFn: () =>
      listContentGallery({
        search: appliedSearch || undefined,
        status: statusFilter || undefined,
        categoryId: categoryFilter ? Number(categoryFilter) : undefined,
        pageSize: 100,
      }),
  });

  const statuses = metaQuery.data?.statuses ?? ["Draft", "Published", "Archived"];
  const categories = categoriesQuery.data ?? [];
  const items = galleryQuery.data?.items ?? [];
  const total = galleryQuery.data?.total ?? 0;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["content-gallery"] });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateContentGalleryStatus(id, status),
  });
  const deleteMutation = useMutation({ mutationFn: (id: number) => deleteContentGalleryImage(id) });

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUploadError(null);
    setUploadMessage(null);

    if (files.length === 0) {
      setUploadError("Choose at least one image to upload.");
      return;
    }

    setUploading(true);
    let uploaded = 0;
    const errors: string[] = [];
    for (const file of files) {
      const formData = new FormData();
      formData.append("File", file, file.name);
      if (files.length === 1) {
        if (uploadTitle.trim()) formData.append("Title", uploadTitle.trim());
        if (uploadAltText.trim()) formData.append("AltText", uploadAltText.trim());
        if (uploadCaption.trim()) formData.append("Caption", uploadCaption.trim());
      }
      if (uploadCategoryID) formData.append("CategoryID", uploadCategoryID);
      formData.append("Status", uploadStatus);
      formData.append("SortOrder", uploadSortOrder || "0");

      try {
        await uploadContentGalleryImage(formData);
        uploaded += 1;
      } catch (error) {
        errors.push(`${file.name}: ${getApiErrorMessage(error, "upload failed")}`);
      }
    }

    setUploading(false);
    if (uploaded > 0) {
      setUploadMessage(`${uploaded} image(s) uploaded.`);
      setFiles([]);
      setUploadTitle("");
      setUploadAltText("");
      setUploadCaption("");
      await refresh();
    }
    if (errors.length > 0) {
      setUploadError(errors.join(" "));
    }
  };

  const openEdit = (item: GalleryItem) => {
    setEditItem(item);
    setEditForm({
      title: item.title,
      caption: item.caption ?? "",
      altText: item.altText,
      imageUrl: item.imageUrl,
      categoryID: item.categoryID != null ? String(item.categoryID) : "",
      status: item.status,
      sortOrder: String(item.sortOrder),
    });
    setEditError(null);
  };

  const handleEditSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editItem || !editForm) return;

    if (!editForm.title.trim() || !editForm.altText.trim()) {
      setEditError("Title and alt text are required.");
      return;
    }

    const payload: GalleryUpdatePayload = {
      title: editForm.title.trim(),
      caption: editForm.caption.trim() || null,
      altText: editForm.altText.trim(),
      imageUrl: editForm.imageUrl.trim() || null,
      categoryID: editForm.categoryID ? Number(editForm.categoryID) : null,
      status: editForm.status,
      sortOrder: Number(editForm.sortOrder) || 0,
    };

    setSavingEdit(true);
    setEditError(null);
    try {
      await updateContentGalleryImage(editItem.imageID, payload);
      setEditItem(null);
      setEditForm(null);
      await refresh();
    } catch (error) {
      setEditError(getApiErrorMessage(error, "Unable to update the gallery image."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (item: GalleryItem, nextStatus: string) => {
    if (nextStatus === item.status) return;
    setActionError(null);
    setStatusBusyId(item.imageID);
    try {
      await statusMutation.mutateAsync({ id: item.imageID, status: nextStatus });
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to update gallery image status."));
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (item: GalleryItem) => {
    if (!window.confirm(`Delete "${item.title}" from the gallery?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(item.imageID);
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to delete the gallery image."));
    }
  };

  return (
    <div className="space-y-6">
      {uploadMessage && <InlineAlert type="success">{uploadMessage}</InlineAlert>}
      {uploadError && <InlineAlert type="error">{uploadError}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <form onSubmit={(event) => void handleUpload(event)} className="rounded-xl border border-dashed border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg text-foreground">
              <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" /> Upload gallery images
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Images are stored in Azure Blob Storage. JPEG, PNG, WebP, or GIF up to 10 MB each.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="gallery-files" className={labelClass}>Image files</label>
            <input
              id="gallery-files"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
              disabled={uploading}
              className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground`}
            />
            {files.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">{files.length} file(s) selected</p>
            )}
          </div>
          {files.length === 1 && (
            <>
              <div>
                <label htmlFor="gallery-title" className={labelClass}>Title</label>
                <input id="gallery-title" type="text" maxLength={200} value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="gallery-alt" className={labelClass}>Alt text</label>
                <input id="gallery-alt" type="text" maxLength={250} value={uploadAltText} onChange={(event) => setUploadAltText(event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="gallery-caption" className={labelClass}>Caption</label>
                <input id="gallery-caption" type="text" maxLength={500} value={uploadCaption} onChange={(event) => setUploadCaption(event.target.value)} className={inputClass} />
              </div>
            </>
          )}
          <div>
            <label htmlFor="gallery-upload-category" className={labelClass}>Category</label>
            <select id="gallery-upload-category" value={uploadCategoryID} onChange={(event) => setUploadCategoryID(event.target.value)} className={inputClass}>
              <option value="">Uncategorized</option>
              {categories.map((category) => (
                <option key={category.optionID} value={category.optionID}>{category.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gallery-upload-status" className={labelClass}>Status</label>
            <select id="gallery-upload-status" value={uploadStatus} onChange={(event) => setUploadStatus(event.target.value)} className={inputClass}>
              {statuses.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gallery-upload-order" className={labelClass}>Sort order</label>
            <input id="gallery-upload-order" type="number" value={uploadSortOrder} onChange={(event) => setUploadSortOrder(event.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="mt-4">
          <Button type="submit" disabled={uploading || files.length === 0}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UploadCloud className="h-4 w-4" aria-hidden="true" />}
            {uploading ? "Uploading..." : "Upload images"}
          </Button>
        </div>
      </form>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedSearch(searchInput.trim());
        }}
        className="grid gap-3 sm:grid-cols-4"
      >
        <div className="sm:col-span-2">
          <label htmlFor="gallery-search" className={labelClass}>Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id="gallery-search" type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search title, caption, alt text" className={`${inputClass} pl-9`} />
          </div>
        </div>
        <div>
          <label htmlFor="gallery-status-filter" className={labelClass}>Status</label>
          <select id="gallery-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass}>
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="gallery-category-filter" className={labelClass}>Category</label>
          <select id="gallery-category-filter" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={inputClass}>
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
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" /> Clear filters
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void galleryQuery.refetch()} disabled={galleryQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 ${galleryQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
          </Button>
        </div>
      </form>

      {galleryQuery.isLoading ? (
        <LoadingPanel label="Loading gallery..." />
      ) : galleryQuery.isError ? (
        <ErrorPanel message={getApiErrorMessage(galleryQuery.error, "Unable to load gallery.")} onRetry={() => void galleryQuery.refetch()} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ImageIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No gallery images found</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload images or adjust the filters.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{total} image(s)</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <article key={item.imageID} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="aspect-[4/3] bg-muted">
                  <img src={item.imageUrl} alt={item.altText} className="h-full w-full object-cover" loading="lazy" />
                </div>
                <div className="space-y-3 p-4">
                  <div>
                    <h4 className="font-medium text-foreground line-clamp-1">{item.title}</h4>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.categoryName ?? "Uncategorized"} · Order {item.sortOrder}
                    </p>
                    {item.caption && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.caption}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`gallery-status-${item.imageID}`} className="sr-only">Status for {item.title}</label>
                    <select
                      id={`gallery-status-${item.imageID}`}
                      value={item.status}
                      disabled={statusBusyId === item.imageID}
                      onChange={(event) => void handleStatusChange(item, event.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                    {statusBusyId === item.imageID && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />}
                  </div>
                  <p className="text-xs text-muted-foreground">Uploaded {formatDateTimeValue(item.uploadedAt)}</p>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEdit(item)} className="flex-1">
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleDelete(item)}
                      className="text-destructive hover:text-destructive"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {editItem && editForm && (
        <Modal title="Edit Gallery Image" onClose={() => !savingEdit && setEditItem(null)} maxWidth="max-w-2xl">
          <form onSubmit={(event) => void handleEditSave(event)} className="space-y-4">
            {editError && <InlineAlert type="error">{editError}</InlineAlert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="gallery-edit-title" className={labelClass}>Title <span className="text-destructive">*</span></label>
                <input
                  id="gallery-edit-title"
                  type="text"
                  required
                  maxLength={200}
                  value={editForm.title}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, title: event.target.value } : prev))}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="gallery-edit-alt" className={labelClass}>Alt text <span className="text-destructive">*</span></label>
                <input
                  id="gallery-edit-alt"
                  type="text"
                  required
                  maxLength={250}
                  value={editForm.altText}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, altText: event.target.value } : prev))}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="gallery-edit-caption" className={labelClass}>Caption</label>
              <textarea
                id="gallery-edit-caption"
                rows={2}
                maxLength={500}
                value={editForm.caption}
                onChange={(event) => setEditForm((prev) => (prev ? { ...prev, caption: event.target.value } : prev))}
                className={`${inputClass} resize-y`}
              />
            </div>
            <div>
              <label htmlFor="gallery-edit-url" className={labelClass}>Image URL</label>
              <input
                id="gallery-edit-url"
                type="text"
                maxLength={1000}
                value={editForm.imageUrl}
                onChange={(event) => setEditForm((prev) => (prev ? { ...prev, imageUrl: event.target.value } : prev))}
                className={inputClass}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="gallery-edit-category" className={labelClass}>Category</label>
                <select
                  id="gallery-edit-category"
                  value={editForm.categoryID}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, categoryID: event.target.value } : prev))}
                  className={inputClass}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((category) => (
                    <option key={category.optionID} value={category.optionID}>{category.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gallery-edit-status" className={labelClass}>Status</label>
                <select
                  id="gallery-edit-status"
                  value={editForm.status}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, status: event.target.value } : prev))}
                  className={inputClass}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gallery-edit-order" className={labelClass}>Sort order</label>
                <input
                  id="gallery-edit-order"
                  type="number"
                  value={editForm.sortOrder}
                  onChange={(event) => setEditForm((prev) => (prev ? { ...prev, sortOrder: event.target.value } : prev))}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setEditItem(null)} disabled={savingEdit}>Cancel</Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
