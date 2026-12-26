import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Calendar,
  ClipboardCheck,
  Contact,
  Image as ImageIcon,
  Inbox,
  ListTree,
  Newspaper,
} from "lucide-react";
import { EventsManager } from "./content/EventsManager";
import { NewsManager } from "./content/NewsManager";
import { GalleryManager } from "./content/GalleryManager";
import { StatsManager } from "./content/StatsManager";
import { InquiriesManager } from "./content/InquiriesManager";
import { ChannelsManager } from "./content/ChannelsManager";
import { RegistrationsManager } from "./content/RegistrationsManager";
import { OptionsManager } from "./content/OptionsManager";

const TABS = [
  { key: "events", label: "Events", icon: Calendar },
  { key: "news", label: "News", icon: Newspaper },
  { key: "gallery", label: "Gallery", icon: ImageIcon },
  { key: "stats", label: "Public Stats", icon: BarChart3 },
  { key: "inquiries", label: "Inquiries", icon: Inbox },
  { key: "channels", label: "Contact Channels", icon: Contact },
  { key: "registrations", label: "Event Registrations", icon: ClipboardCheck },
  { key: "options", label: "Categories & Statuses", icon: ListTree },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function ContentManagement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "events";
  const activeTab: TabKey = TABS.some((tab) => tab.key === requestedTab)
    ? (requestedTab as TabKey)
    : "events";

  const setTab = (tab: TabKey) => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-foreground">Unified Content Management</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage events, news, gallery images, public statistics, contact details and inquiries, event
          registrations, and the categories/statuses that power every content form.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Content management sections"
        className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`content-tab-${tab.key}`}
              aria-selected={active}
              aria-controls={`content-panel-${tab.key}`}
              onClick={() => setTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`content-panel-${activeTab}`}
        aria-labelledby={`content-tab-${activeTab}`}
      >
        {activeTab === "events" && <EventsManager />}
        {activeTab === "news" && <NewsManager />}
        {activeTab === "gallery" && <GalleryManager />}
        {activeTab === "stats" && <StatsManager />}
        {activeTab === "inquiries" && <InquiriesManager />}
        {activeTab === "channels" && <ChannelsManager />}
        {activeTab === "registrations" && <RegistrationsManager />}
        {activeTab === "options" && <OptionsManager />}
      </div>
    </div>
  );
}
