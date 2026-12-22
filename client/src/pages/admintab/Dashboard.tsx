import { Link } from "react-router-dom";
import { Users, Calendar, Newspaper, Image as ImageIcon, QrCode, ChevronRight, Info } from "lucide-react";
import { SITE_STATS } from "@/data/siteStats";

const stats = [
  {
    label: "Published Events",
    value: String(SITE_STATS.events),
    caption: "Visible on the public Events section",
    icon: Calendar,
    color: "gradient-blue",
  },
  {
    label: "Published News",
    value: String(SITE_STATS.news),
    caption: "Visible on the public News section",
    icon: Newspaper,
    color: "gradient-hero",
  },
  {
    label: "Gallery Photos",
    value: String(SITE_STATS.galleryImages),
    caption: "Shown in the public Gallery section",
    icon: ImageIcon,
    color: "bg-secondary",
  },
  {
    label: "Member Directory",
    value: "Demo",
    caption: "Sample records until the member API is connected",
    icon: Users,
    color: "gradient-gold",
  },
];

const quickActions = [
  {
    title: "Generate Verification QR",
    description: "Create single or bulk QR codes with secure verification tokens.",
    href: "/admin/generate-qr",
    icon: QrCode,
  },
  {
    title: "Review Member Directory",
    description: "Browse and filter sample member records.",
    href: "/admin/members",
    icon: Users,
  },
  {
    title: "Manage Gallery Uploads",
    description: "Upload images or review the current gallery service status.",
    href: "/admin/gallery",
    icon: ImageIcon,
  },
];

export default function Admin() {
  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card border border-border rounded-xl p-6">
            <div className="flex justify-between mb-4">
              <div className={`w-10 h-10 rounded-lg ${stat.color} flex items-center justify-center`}>
                <stat.icon className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
            </div>
            <div className="text-3xl font-display text-foreground">{stat.value}</div>
            <div className="text-sm font-medium text-foreground/80">{stat.label}</div>
            <p className="text-xs text-muted-foreground mt-1">{stat.caption}</p>
          </div>
        ))}
      </div>

      {/* Honest status notice */}
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
        <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Site content overview</p>
          <p className="mt-1">
            Events, News, and Settings management are not connected to the backend yet and are hidden
            from the admin navigation. Content counts above reflect what is currently published on the
            public website.
          </p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="bg-card border border-border rounded-xl p-6">
        <h2 className="text-xl font-display mb-4 text-foreground">Admin Tools</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              to={action.href}
              className="group rounded-xl border border-border p-4 hover:border-primary/40 hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <action.icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <ChevronRight
                  className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors"
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-semibold text-foreground text-sm">{action.title}</h3>
              <p className="text-sm text-muted-foreground mt-1">{action.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
