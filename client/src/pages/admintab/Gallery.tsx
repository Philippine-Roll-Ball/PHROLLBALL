import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  UploadCloud,
  Image as ImageIcon,
  Loader2,
  Trash2,
  CheckSquare,
  X,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  getGalleryImages,
  uploadGalleryImages,
  deleteGalleryImages,
  type GalleryImage,
} from "../../services/galleryService";
import { useAuth } from "@/hook/useAuth";

type RawGalleryImage = {
  id?: string;
  Id?: string;
  imageUrl?: string;
  ImageUrl?: string;
  uploadedBy?: string;
  UploadedBy?: string;
  uploadDate?: string;
  uploadedAt?: string;
  UploadedAt?: string;
  mimeType?: string;
  MimeType?: string;
};

function normalizeGalleryImages(data: unknown): GalleryImage[] {
  const rawList: RawGalleryImage[] = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
    ? ((data as { items: RawGalleryImage[] }).items)
    : [];

  return rawList
    .map((raw, index): GalleryImage | null => {
      const imageUrl = raw.imageUrl ?? raw.ImageUrl;
      if (!imageUrl) return null;
      return {
        id: raw.id ?? raw.Id ?? `gallery-${index}`,
        imageUrl,
        uploadedBy: raw.uploadedBy ?? raw.UploadedBy,
        uploadDate: raw.uploadDate ?? raw.uploadedAt ?? raw.UploadedAt,
        mimeType: raw.mimeType ?? raw.MimeType,
      };
    })
    .filter((image): image is GalleryImage => Boolean(image));
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const err = error as {
      response?: { data?: unknown; status?: number };
      message?: string;
    };
    const data = err.response?.data;
    if (typeof data === "string" && data.trim()) return data.trim();
    if (data && typeof data === "object" && "message" in data) {
      const message = (data as { message?: unknown }).message;
      if (typeof message === "string" && message.trim()) return message;
    }
    if (err.response?.status) {
      return `${fallback} (HTTP ${err.response.status})`;
    }
    if (err.message) return `${fallback} ${err.message}`;
  }
  return fallback;
}

export function Gallery() {
  const { user } = useAuth();
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchImages = useCallback(async () => {
    try {
      setIsLoading(true);
      setFetchError(null);
      const data = await getGalleryImages();
      setImages(normalizeGalleryImages(data));
    } catch (error) {
      console.error("Failed to fetch images:", error);
      setImages([]);
      setFetchError(
        getErrorMessage(
          error,
          "Unable to load gallery images. The gallery service may be unavailable."
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchImages();
  }, [fetchImages]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setActionError(null);
    setActionMessage(null);
    const formData = new FormData();

    formData.append("UploadedBy", user?.email ?? "Admin");
    Array.from(files).forEach((file) => {
      formData.append("Files", file);
    });

    try {
      await uploadGalleryImages(formData);
      setActionMessage(`${files.length} image(s) uploaded successfully.`);
      await fetchImages();
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Error uploading:", error);
      setActionError(getErrorMessage(error, "Unable to upload the selected images."));
    } finally {
      setIsUploading(false);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((imgId) => imgId !== id) : [...prev, id]
    );
  };

  const handleDeleteSelected = async () => {
    if (
      !window.confirm(
        `Are you sure you want to delete ${selectedIds.length} images? This cannot be undone.`
      )
    ) {
      return;
    }

    setIsDeleting(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await deleteGalleryImages(selectedIds);
      setSelectedIds([]);
      setActionMessage("Selected images were deleted.");
      await fetchImages();
    } catch (error) {
      console.error("Error deleting images", error);
      setActionError(getErrorMessage(error, "Unable to delete the selected images."));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 animate-in fade-in duration-300">
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}
      {actionMessage && (
        <div
          role="status"
          className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
        >
          {actionMessage}
        </div>
      )}

      {/* Upload Dropzone */}
      <div className="bg-card border border-dashed border-border rounded-xl p-8 text-center hover:bg-muted/50 transition-colors">
        <input
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={handleFileUpload}
          disabled={isUploading}
          aria-label="Choose gallery images to upload"
        />

        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            {isUploading ? (
              <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
            ) : (
              <UploadCloud className="w-8 h-8" aria-hidden="true" />
            )}
          </div>
          <div>
            <h3 className="font-display text-lg">
              {isUploading ? "Uploading your images..." : "Upload to Gallery"}
            </h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              Drag and drop your images here, or click to browse. Supports bulk upload.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="px-6 py-2 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              Select Files
            </button>
          </div>
        </div>
      </div>

      {/* Image Grid */}
      <div>
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h3 className="font-display text-xl flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
            Recent Uploads
            <span className="text-muted-foreground text-sm">({images.length})</span>
          </h3>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-3 animate-in slide-in-from-right-4">
              <span className="text-sm font-medium text-primary">{selectedIds.length} selected</span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                title="Clear selection"
                aria-label="Clear selection"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={isDeleting}
                className="flex items-center gap-2 px-4 py-2 bg-destructive text-destructive-foreground text-sm font-medium rounded-lg hover:opacity-90 disabled:opacity-50 transition-all"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                )}
                Delete Selected
              </button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center p-12" role="status" aria-live="polite">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Loading gallery images...</span>
          </div>
        ) : fetchError ? (
          <div
            role="alert"
            className="text-center p-10 border rounded-xl border-destructive/30 bg-destructive/5"
          >
            <AlertTriangle
              className="w-10 h-10 mx-auto mb-3 text-destructive"
              aria-hidden="true"
            />
            <h4 className="font-display text-lg text-foreground mb-2">
              Gallery could not be loaded
            </h4>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto mb-4">{fetchError}</p>
            <button
              type="button"
              onClick={() => void fetchImages()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : images.length === 0 ? (
          <div className="text-center p-12 border rounded-xl border-dashed bg-card/50 text-muted-foreground">
            No images in the gallery yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((img) => {
              const isSelected = selectedIds.includes(img.id);

              return (
                <button
                  type="button"
                  key={img.id}
                  onClick={() => toggleSelection(img.id)}
                  aria-pressed={isSelected}
                  aria-label={`Select gallery image${img.uploadDate ? ` uploaded ${new Date(img.uploadDate).toLocaleDateString()}` : ""}`}
                  className={`group relative aspect-square rounded-xl overflow-hidden bg-muted cursor-pointer transition-all duration-200 text-left ${
                    isSelected
                      ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                      : "border border-transparent hover:border-border"
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt="Gallery upload"
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      isSelected ? "scale-105" : "group-hover:scale-105"
                    }`}
                    loading="lazy"
                  />

                  <div
                    className={`absolute inset-0 transition-opacity flex flex-col justify-between p-3 ${
                      isSelected
                        ? "bg-primary/20 opacity-100"
                        : "bg-black/40 opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    <div className="flex justify-end">
                      <div
                        className={`w-6 h-6 rounded border flex items-center justify-center transition-colors ${
                          isSelected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-white/70 text-transparent"
                        }`}
                      >
                        <CheckSquare className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>

                    <div className="mt-auto">
                      {img.uploadDate && !Number.isNaN(new Date(img.uploadDate).getTime()) && (
                        <p className="text-white text-xs font-medium drop-shadow-md truncate">
                          {new Date(img.uploadDate).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
