import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import {
  briefing,
  coron,
  dona,
  dubai,
  goal,
  phteam,
  roll,
  tog,
  training,
} from "@/assets/gallery";

const IMAGES = [
  { src: goal, alt: "Athlete scoring a goal", span: "sm:col-span-2 sm:row-span-2" },
  { src: phteam, alt: "Philippine Roll Ball team", span: "" },
  { src: dubai, alt: "Team representing at the World Cup in Dubai", span: "" },
  { src: training, alt: "Youth training session", span: "sm:col-span-2" },
  { src: briefing, alt: "Coach briefing the team", span: "" },
  { src: coron, alt: "Coron Roll Ball skaters", span: "" },
  { src: tog, alt: "Team celebrating together", span: "" },
  { src: roll, alt: "Athlete handling the roll ball", span: "" },
  { src: dona, alt: "Roll Ball community moment", span: "" },
];

export function GallerySection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const closeLightbox = useCallback(() => setActiveIndex(null), []);
  const showPrev = useCallback(() => {
    setActiveIndex((prev) => (prev === null ? prev : (prev - 1 + IMAGES.length) % IMAGES.length));
  }, []);
  const showNext = useCallback(() => {
    setActiveIndex((prev) => (prev === null ? prev : (prev + 1) % IMAGES.length));
  }, []);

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

  const activeImage = activeIndex === null ? null : IMAGES[activeIndex];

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

        <div className="mt-12 grid auto-rows-[200px] grid-cols-2 gap-4 sm:grid-cols-4">
          {IMAGES.map((img, index) => (
            <button
              type="button"
              key={img.alt}
              onClick={() => setActiveIndex(index)}
              aria-label={`View larger image: ${img.alt}`}
              aria-haspopup="dialog"
              className={`group relative overflow-hidden rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${img.span}`}
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                width={800}
                height={800}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/30" />
              <span className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-primary opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <ZoomIn className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeImage && activeIndex !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${activeImage.alt}`}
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
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={showPrev}
            className="absolute left-3 sm:left-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Previous image"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <figure className="max-w-5xl text-center">
            <img
              src={activeImage.src}
              alt={activeImage.alt}
              className="mx-auto max-h-[75vh] w-auto rounded-xl object-contain"
            />
            <figcaption className="mt-3 text-sm text-white">
              {activeImage.alt}
              <span className="ml-2 text-white/70">
                ({activeIndex + 1} / {IMAGES.length})
              </span>
            </figcaption>
          </figure>

          <button
            type="button"
            onClick={showNext}
            className="absolute right-3 sm:right-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Next image"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
