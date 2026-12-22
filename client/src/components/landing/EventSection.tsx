import { useState } from "react";
import { ChevronDown, MapPin, Trophy, CalendarDays, Volleyball } from "lucide-react";
import heroBg from "@/assets/hero-bg.jpg";
import tog from "@/assets/gallery/tog.jpg";
import heroBg2 from "@/assets/herobg2.jpg";
import lrbfc from "@/assets/events/lrbfc_concluded.png";
import tryout from "@/assets/news/tryout.jpg";
import coron_skaters from "@/assets/news/coron_skaters.jpg";

const EVENTS = [
  {
    endDate: "2026-10-24",
    date: "OCT 23-24, 2026",
    location: "Coron, Palawan",
    icon: CalendarDays,
    image: coron_skaters,
    title: "PRBA National Games (Tentative)",
    body: "The PRBA National Games will be hosted by the Coron Roll Ball Association in Coron, Palawan.",
  },
  {
    endDate: "2026-09-20",
    date: "SEP 18-20, 2026",
    location: "Quezon City",
    icon: CalendarDays,
    image: tog,
    title: "Coaching for Coaches",
    body: "PRBA will hold a sports seminar focused on Roll Ball to enhance coaches' technical skills.",
  },
  {
    endDate: "2026-06-27",
    date: "JUN 27, 2026",
    location: "Silvina, Quezon City",
    icon: Trophy,
    image: lrbfc,
    title: "Luzon Roll Ball Friendship Cup 2026",
    body: "Regional champions from across the country converge at Silvina Court, Quezon City for the biggest domestic Roll Ball tournament of the year.",
  },
  {
    endDate: "2026-06-15",
    date: "JUN 15, 2026",
    location: "Metro Manila, Philippines",
    icon: Trophy,
    image: heroBg2,
    title: "First Luzon Roll Ball Cup — Opening Rounds",
    body: "The opening rounds of the first-ever Luzon Roll Ball Cup wrapped up with strong showings from CRBA, URS RBA, and Lingayen Roll Ball.",
  },
  {
    endDate: "2025-12-23",
    date: "DEC 23, 2025",
    location: "Dubai, UAE",
    icon: Trophy,
    image: heroBg,
    title: "7th Roll Ball World Cup",
    body: "Team Philippines proudly represented the country at the 7th Roll Ball World Cup held in Dubai, UAE.",
  },
  {
    endDate: "2026-09-24",
    date: "SEP 10, 17, 24, 2026",
    location: "Quezon City",
    icon: Volleyball,
    image: tryout,
    title: "PRBA Tryouts",
    body: "Elite athletes gathered for intensive tryouts and a training camp as part of PRBA's national team program.",
  },
];

const INITIAL_EVENT_COUNT = 3;

function isUpcoming(endDate: string) {
  const end = new Date(`${endDate}T23:59:59`);
  return !Number.isNaN(end.getTime()) && end.getTime() >= Date.now();
}

export function EventSection() {
  const [showAll, setShowAll] = useState(false);
  const visibleEvents = showAll ? EVENTS : EVENTS.slice(0, INITIAL_EVENT_COUNT);

  return (
    <section id="events" className="scroll-mt-16 md:scroll-mt-20 bg-muted py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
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

        {/* Cards */}
        <div className="mt-12 grid gap-7 md:grid-cols-3">
          {visibleEvents.map((item) => {
            const Icon = item.icon;
            const upcoming = isUpcoming(item.endDate);

            return (
              <article
                key={item.title}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                {/* Image */}
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />

                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider shadow ${
                      upcoming
                        ? "bg-primary text-primary-foreground"
                        : "bg-background/90 text-foreground"
                    }`}
                  >
                    {upcoming ? "Upcoming" : "Recent"}
                  </span>

                  <span className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-background/90 text-primary shadow">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                {/* Content */}
                <div className="p-6">
                  <span className="text-xs font-bold uppercase tracking-wider text-flag-red">
                    {item.date}
                  </span>

                  <h3 className="mt-2 font-display text-lg font-bold leading-snug text-foreground">
                    {item.title}
                  </h3>

                  <div className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.location}</span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        {EVENTS.length > INITIAL_EVENT_COUNT && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              aria-expanded={showAll}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showAll ? "Show fewer events" : `Show all ${EVENTS.length} events`}
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showAll ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
