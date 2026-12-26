import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CalendarDays, ChevronDown, MapPin, RefreshCw, Trophy } from "lucide-react";
import { listPublicEvents, type PublicEvent } from "@/services/publicSiteService";
import { formatEventDateRange } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";

const INITIAL_EVENT_COUNT = 3;

function EventCard({ event }: { event: PublicEvent }) {
  const dateLabel = formatEventDateRange(event.startDate, event.endDate);

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative h-48 overflow-hidden bg-muted">
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
            <Trophy className="h-12 w-12 text-primary/60" aria-hidden="true" />
          </div>
        )}

        <span
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider shadow ${
            event.isUpcoming
              ? "bg-primary text-primary-foreground"
              : "bg-background/90 text-foreground"
          }`}
        >
          {event.isUpcoming ? "Upcoming" : "Recent"}
        </span>

        {event.categoryName && (
          <span className="absolute right-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground shadow">
            {event.categoryName}
          </span>
        )}
      </div>

      <div className="p-6">
        <span className="text-xs font-bold uppercase tracking-wider text-flag-red">
          {dateLabel}
        </span>

        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-foreground">
          {event.title}
        </h3>

        {event.location && (
          <div className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{event.location}</span>
          </div>
        )}

        {event.description && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{event.description}</p>
        )}
      </div>
    </article>
  );
}

export function EventSection() {
  const [showAll, setShowAll] = useState(false);
  const eventsQuery = useQuery({
    queryKey: ["public-events"],
    queryFn: () => listPublicEvents(),
  });

  const events = eventsQuery.data ?? [];
  const visibleEvents = showAll ? events : events.slice(0, INITIAL_EVENT_COUNT);

  return (
    <section id="events" className="scroll-mt-16 md:scroll-mt-20 bg-muted py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
              Tournaments &amp; Events
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">
              Recent results and upcoming Roll Ball action.
            </p>
          </div>
        </div>

        {eventsQuery.isLoading ? (
          <div className="mt-12 grid gap-7 md:grid-cols-3" role="status" aria-live="polite">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-96 animate-pulse rounded-2xl border border-border bg-card/60" />
            ))}
            <span className="sr-only">Loading events...</span>
          </div>
        ) : eventsQuery.isError ? (
          <div
            role="alert"
            className="mt-12 rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
          >
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-destructive" aria-hidden="true" />
            <p className="font-medium text-foreground">Events could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {getApiErrorMessage(eventsQuery.error, "Please try again in a moment.")}
            </p>
            <button
              type="button"
              onClick={() => void eventsQuery.refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <CalendarDays className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">No events published yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Check back soon for upcoming tournaments and activities.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-12 grid gap-7 md:grid-cols-3">
              {visibleEvents.map((event) => (
                <EventCard key={event.eventID} event={event} />
              ))}
            </div>

            {events.length > INITIAL_EVENT_COUNT && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  aria-expanded={showAll}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showAll ? "Show fewer events" : `Show all ${events.length} events`}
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
    </section>
  );
}
