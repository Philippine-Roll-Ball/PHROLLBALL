import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronDown, Newspaper, RefreshCw, X } from "lucide-react";
import { getPublicNews, listPublicNews, type PublicNews } from "@/services/publicSiteService";
import { formatDateSafe } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";

const INITIAL_NEWS_COUNT = 6;

function NewsCard({ item, onOpen }: { item: PublicNews; onOpen: (id: number) => void }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative h-48 overflow-hidden bg-muted">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.headline}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
            <Newspaper className="h-12 w-12 text-primary/60" aria-hidden="true" />
          </div>
        )}

        {item.categoryName && (
          <span className="absolute right-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground shadow">
            {item.categoryName}
          </span>
        )}
      </div>

      <div className="p-6">
        <span className="text-xs font-bold uppercase tracking-wider text-flag-red">
          {formatDateSafe(item.publishedAt, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>

        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-foreground">
          {item.headline}
        </h3>

        {item.excerpt && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.excerpt}</p>
        )}

        <button
          type="button"
          onClick={() => onOpen(item.id)}
          className="mt-4 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          Read more
        </button>
      </div>
    </article>
  );
}

export function NewsSection() {
  const [showAll, setShowAll] = useState(false);
  const [selectedNewsId, setSelectedNewsId] = useState<number | null>(null);

  const newsQuery = useQuery({
    queryKey: ["public-news"],
    queryFn: () => listPublicNews(),
  });

  const detailQuery = useQuery({
    queryKey: ["public-news-detail", selectedNewsId],
    queryFn: () => getPublicNews(selectedNewsId as number),
    enabled: selectedNewsId !== null,
  });

  const news = newsQuery.data ?? [];
  const visibleNews = showAll ? news : news.slice(0, INITIAL_NEWS_COUNT);

  return (
    <section id="news" className="scroll-mt-16 md:scroll-mt-20 bg-muted py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
              Latest News
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">
              Stay updated with PRBA movements.
            </p>
          </div>
        </div>

        {newsQuery.isLoading ? (
          <div className="mt-12 grid gap-7 md:grid-cols-3" role="status" aria-live="polite">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-96 animate-pulse rounded-2xl border border-border bg-card/60" />
            ))}
            <span className="sr-only">Loading news...</span>
          </div>
        ) : newsQuery.isError ? (
          <div
            role="alert"
            className="mt-12 rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
          >
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" aria-hidden="true" />
            <p className="font-medium text-foreground">News could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {getApiErrorMessage(newsQuery.error, "Please try again in a moment.")}
            </p>
            <button
              type="button"
              onClick={() => void newsQuery.refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : news.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <Newspaper className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">No news published yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              PRBA announcements and updates will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-12 grid gap-7 md:grid-cols-3">
              {visibleNews.map((item) => (
                <NewsCard key={item.id} item={item} onOpen={setSelectedNewsId} />
              ))}
            </div>

            {news.length > INITIAL_NEWS_COUNT && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  aria-expanded={showAll}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showAll ? "Show fewer stories" : `Show all ${news.length} stories`}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showAll ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {selectedNewsId !== null && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="news-detail-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedNewsId(null);
          }}
        >
          <div className="my-6 w-full max-w-2xl rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-flag-red">
                  {detailQuery.data?.categoryName ?? "News"}
                </p>
                <h3 id="news-detail-title" className="mt-1 font-display text-xl font-bold text-foreground">
                  {detailQuery.data?.headline ?? "Loading article..."}
                </h3>
                {detailQuery.data && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDateSafe(detailQuery.data.publishedAt, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                    {detailQuery.data.author ? ` · ${detailQuery.data.author}` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedNewsId(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close article"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5">
              {detailQuery.isLoading ? (
                <div className="space-y-3" role="status" aria-live="polite">
                  <div className="h-4 w-full animate-pulse rounded bg-muted" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                  <span className="sr-only">Loading article...</span>
                </div>
              ) : detailQuery.isError ? (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {getApiErrorMessage(detailQuery.error, "Unable to load this article.")}
                </div>
              ) : detailQuery.data ? (
                <>
                  {detailQuery.data.imageUrl && (
                    <img
                      src={detailQuery.data.imageUrl}
                      alt={detailQuery.data.headline}
                      className="mb-4 max-h-80 w-full rounded-xl object-cover"
                    />
                  )}
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {detailQuery.data.body}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
