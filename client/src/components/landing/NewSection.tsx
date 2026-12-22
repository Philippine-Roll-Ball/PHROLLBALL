import { useState } from "react";
import { ChevronDown, Newspaper, Video, Award, Volleyball } from "lucide-react";

import courtesy_call from "@/assets/news/courtesy_call.jpg";
import psc_award from "@/assets/news/psc_award.jpg";
import dubai from "@/assets/news/dubai.jpg";
import coron_skaters from "@/assets/news/coron_skaters.jpg";
import welcome_lingayen from "@/assets/news/welcome_lingayen.png";
import silvina_moa_signing from "@/assets/news/silvina_moa_signing.jpg";
import first_friendship_cup from "@/assets/news/first_friendship_cup.jpg";
import featured_lrbfc from "@/assets/news/featured_lrbfc.png";
import larong_pinoy from "@/assets/news/larong_pinoy.png";
import aha from "@/assets/news/aha.png";
import training_dona from "@/assets/news/training_dona.png";

const NEWS = [
  {
    date: "JUL 03, 2026",
    icon: Newspaper,
    image: featured_lrbfc,
    title: "Luzon Roll Ball Friendship Cup, Featured on PTV Sports",
    body: "The concluded Luzon Roll Ball Friendship Cup — the first Roll Ball tournament hosted by PRBA — was featured on PTV Sports in recognition of this remarkable achievement.",
  },
  {
    date: "JUN 18, 2026",
    icon: Award,
    image: psc_award,
    title: "Philippine Sports Commission (PSC) Awarding",
    body: "The Philippine Roll Ball Association, Inc. (PRBA) proudly recognizes and awards the athletes who represented the Philippines in the 4th Asian Roll Ball Championship and the 7th Roll Ball World Cup 2025.",
  },
  {
    date: "JUN 18, 2026",
    icon: Newspaper,
    image: courtesy_call,
    title: "Courtesy Call with PSC Executive Director",
    body: "PRBA conducted a courtesy call with Philippine Sports Commission (PSC) Executive Director Atty. Guillermo Iroy to discuss initiatives and opportunities for the continued growth and development of Roll Ball and other roller skating sports in the Philippines.",
  },
  {
    date: "JUN 15, 2026",
    icon: Newspaper,
    image: first_friendship_cup,
    title: "First Luzon Roll Ball Cup Opened!",
    body: "The first-ever Luzon Roll Ball Cup has been opened by PRBA, inviting various Roll Ball Associations including CRBA, URS RBA, and Lingayen Roll Ball.",
  },
  {
    date: "JUN 2, 2026",
    icon: Newspaper,
    image: silvina_moa_signing,
    title: "MOA Signing at Silvina Court",
    body: "The Philippine Roll Ball Association (PRBA) successfully signed a Memorandum of Agreement with the Silvina Village Homeowners Association Inc. in collaboration with URS RBA.",
  },
  {
    date: "MAY 7, 2026",
    icon: Newspaper,
    image: welcome_lingayen,
    title: "Lingayen Roll Ball Unlocked!",
    body: "PRBA, together with URS RBA and Coron RBA, traveled to Pangasinan to introduce Roll Ball to the local skating community.",
  },
  {
    date: "APR 1, 2026",
    icon: Volleyball,
    image: coron_skaters,
    title: "Palawan Roll Ball Association Unlocked!",
    body: "PRBA, led by Ptr. Tony Ortega, formally recognized the newly established Coron Roll Ball Association from the Coron Skaters Club.",
  },
  {
    date: "DEC 23, 2025",
    icon: Volleyball,
    image: dubai,
    title: "7th Roll Ball World Cup in Dubai, UAE",
    body: "The Philippine Roll Ball Association, Inc. (PRBA) proudly represented the Philippines as the national team competed in the 7th Roll Ball World Cup held in Dubai, UAE.",
  },
  {
    date: "SEP 14, 2025",
    icon: Newspaper,
    image: larong_pinoy,
    title: "Philippine Roll Ball Association, Featured on Larong Pinoy",
    body: "The Philippine Roll Ball Association, Inc. (PRBA) proudly introduced the sport to a national sports news channel.",
  },
  {
    date: "OCT 24, 2024",
    icon: Newspaper,
    image: training_dona,
    title: "National Team Training Camp kicks off in Doña Petrona, Quezon City",
    body: "Elite athletes from across the country gathered for intensive training sessions ahead of the 7th Roll Ball World Cup.",
  },
  {
    date: "SEP 20, 2023",
    icon: Video,
    image: aha,
    title: "PRBA, Featured in Official Philippine TV Program AHA",
    body: "Alongside new and long-time members, PRBA continues to promote the sport by introducing Roll Ball on GMA Network's program AHA.",
  },
];

const INITIAL_NEWS_COUNT = 6;

export function NewsSection() {
  const [showAll, setShowAll] = useState(false);
  const visibleNews = showAll ? NEWS : NEWS.slice(0, INITIAL_NEWS_COUNT);

  return (
    <section id="news" className="scroll-mt-16 md:scroll-mt-20 bg-muted py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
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

        {/* Cards */}
        <div className="mt-12 grid gap-7 md:grid-cols-3">
          {visibleNews.map((item) => {
            const Icon = item.icon;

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

                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        {NEWS.length > INITIAL_NEWS_COUNT && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              aria-expanded={showAll}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showAll ? "Show fewer stories" : `Show all ${NEWS.length} stories`}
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
