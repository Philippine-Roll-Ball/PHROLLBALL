import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Image as ImageIcon, RefreshCw, X, ZoomIn } from "lucide-react";
import { listPublicGallery } from "@/services/publicSiteService";
import { getApiErrorMessage } from "@/lib/apiError";

export function GallerySection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const galleryQuery = useQuery({
    queryKey: ["public-gallery"],
    queryFn: () => listPublicGallery(),
  });

  const images = galleryQuery.data ?? [];
  const safeActiveIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length ? activeIndex : null;
  const activeImage = safeActiveIndex === null ? null : images[safeActiveIndex] ?? null;

  const closeLightbox = useCallback(() => setActiveIndex(null), []);
  const showPrev = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null || images.length === 0 ? prev : (prev - 1 + images.length) % images.length
    );
  }, [images.length]);
  const showNext = useCallback(() => {
    setActiveIndex((prev) =>
      prev === null || images.length === 0 ? prev : (prev + 1) % images.length
    );
  }, [images.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, closeLightbox, showPrev, showNext]);

  return (
    <section id="gallery" className="scroll-mt-16 md:scroll-mt-20 bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            Moments on Wheels
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Capturing the heart and soul of Philippine Roll Ball.
          </p>
        </div>

        {galleryQuery.isLoading ? (
          <div
            className="mt-12 grid auto-rows-[200px] grid-cols-2 gap-4 sm:grid-cols-4"
            role="status"
            aria-live="polite"
          >
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="animate-pulse rounded-2xl bg-muted" />
            ))}
            <span className="sr-only">Loading gallery images...</span>
          </div>
        ) : galleryQuery.isError ? (
          <div
            role="alert"
            className="mx-auto mt-12 max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
          >
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" aria-hidden="true" />
            <p className="font-medium text-foreground">Gallery could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {getApiErrorMessage(galleryQuery.error, "Please try again in a moment.")}
            </p>
            <button
              type="button"
              onClick={() => void galleryQuery.refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : images.length === 0 ? (
          <div className="mx-auto mt-12 max-w-xl rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <ImageIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">No gallery images yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Photos uploaded by PRBA administrators will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid auto-rows-[200px] grid-cols-2 gap-4 sm:grid-cols-4">
            {images.map((image, index) => {
              const featured = index === 0 && images.length > 3;
              return (
                <button
                  type="button"
                  key={image.imageID}
                  onClick={() => setActiveIndex(index)}
                  aria-label={`View larger image: ${image.altText}`}
                  aria-haspopup="dialog"
                  className={`group relative overflow-hidden rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    featured ? "sm:col-span-2 sm:row-span-2" : ""
                  }`}
                >
                  <img
                    src={image.imageUrl}
                    alt={image.altText}
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={800}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/30" />
                  {(image.caption || image.title) && (
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      {image.caption || image.title}
                    </span>
                  )}
                  <span className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-primary opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeImage && safeActiveIndex !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${activeImage.altText}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeLightbox();
          }}
        >
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Close image preview"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={showPrev}
            className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:left-6"
            aria-label="Previous image"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <figure className="max-w-5xl text-center">
            <img
              src={activeImage.imageUrl}
              alt={activeImage.altText}
              className="mx-auto max-h-[75vh] w-auto rounded-xl object-contain"
            />
            <figcaption className="mt-3 text-sm text-white">
              {activeImage.caption || activeImage.title}
              <span className="ml-2 text-white/70">
                ({safeActiveIndex + 1} / {images.length})
              </span>
            </figcaption>
          </figure>

          <button
            type="button"
            onClick={showNext}
            className="absolute right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-6"
            aria-label="Next image"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
