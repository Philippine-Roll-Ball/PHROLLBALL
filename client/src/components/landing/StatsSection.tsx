import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw } from "lucide-react";
import { getPublicStats } from "@/services/publicSiteService";
import { ContentIcon } from "@/lib/contentIcons";

export function StatsSection() {
  const statsQuery = useQuery({
    queryKey: ["public-stats"],
    queryFn: () => getPublicStats(),
  });

  const statistics = statsQuery.data?.statistics ?? [];

  if (!statsQuery.isLoading && !statsQuery.isError && statistics.length === 0) {
    return null;
  }

  return (
    <section id="statistics" className="scroll-mt-16 bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mb-3 block text-sm font-medium uppercase tracking-widest text-primary">
            By the Numbers
          </span>
          <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            PRBA Statistics
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            Live counts from the PRBA system of record.
          </p>
        </div>

        {statsQuery.isLoading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-live="polite">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-32 animate-pulse rounded-2xl border border-border bg-card/60" />
            ))}
            <span className="sr-only">Loading PRBA statistics...</span>
          </div>
        ) : statsQuery.isError ? (
          <div
            role="alert"
            className="mx-auto mt-10 max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center"
          >
            <AlertCircle className="mx-auto mb-2 h-6 w-6 text-destructive" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Statistics are temporarily unavailable.</p>
            <button
              type="button"
              onClick={() => void statsQuery.refetch()}
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statistics.map((stat) => (
                <div
                  key={stat.statisticID}
                  className="rounded-2xl border border-border bg-card p-6 text-center transition-all duration-300 hover:border-primary/30"
                >
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10">
                    <ContentIcon name={stat.icon} className="h-5 w-5 text-primary" />
                  </div>
                  <div className="font-display text-3xl font-extrabold text-foreground">
                    {stat.value}
                    {stat.suffix ?? ""}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">{stat.label}</div>
                  {stat.description && (
                    <p className="mt-1 text-xs text-muted-foreground">{stat.description}</p>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>
    </section>
  );
}
