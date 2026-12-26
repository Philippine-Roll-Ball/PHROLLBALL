import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Building2,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Image as ImageIcon,
  Inbox,
  Newspaper,
  QrCode,
  RefreshCw,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getReportSummary } from "@/services/reportService";
import { formatDateTimeValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, LoadingPanel } from "@/pages/admintab/content/shared";

const quickActions = [
  {
    title: "Manage Events",
    description: "Create, publish, and organize PRBA events and registrations.",
    href: "/admin/content?tab=events",
    icon: Calendar,
  },
  {
    title: "Manage News",
    description: "Write and publish announcements and news stories.",
    href: "/admin/content?tab=news",
    icon: Newspaper,
  },
  {
    title: "Manage Gallery",
    description: "Upload images and manage the unified public gallery.",
    href: "/admin/content?tab=gallery",
    icon: ImageIcon,
  },
  {
    title: "Review Inquiries",
    description: "Read and update contact form submissions.",
    href: "/admin/content?tab=inquiries",
    icon: Inbox,
  },
  {
    title: "Review Applications",
    description: "Approve or reject organization and player applications.",
    href: "/admin/applications",
    icon: ClipboardList,
  },
  {
    title: "Generate Verification QR",
    description: "Create single or bulk QR codes with secure verification tokens.",
    href: "/admin/generate-qr",
    icon: QrCode,
  },
];

export default function Admin() {
  const reportQuery = useQuery({
    queryKey: ["report-summary"],
    queryFn: getReportSummary,
  });

  if (reportQuery.isLoading) {
    return (
      <div className="p-4 sm:p-6">
        <LoadingPanel label="Loading dashboard..." />
      </div>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <div className="p-4 sm:p-6">
        <ErrorPanel
          message={getApiErrorMessage(reportQuery.error, "Unable to load dashboard data.")}
          onRetry={() => void reportQuery.refetch()}
        />
      </div>
    );
  }

  const report = reportQuery.data;
  const c = report.counts;

  const stats = [
    {
      label: "Organizations",
      value: String(c.totalOrganizations),
      caption: `${c.approvedOrganizations} approved · ${c.pendingOrganizations} pending`,
      icon: Building2,
      color: "gradient-blue",
    },
    {
      label: "Players",
      value: String(c.totalPlayers),
      caption: `${c.activeMemberships} active memberships`,
      icon: Users,
      color: "gradient-hero",
    },
    {
      label: "Published Events",
      value: String(c.publishedEvents),
      caption: `${c.upcomingEvents} upcoming · ${c.totalEvents} total`,
      icon: Calendar,
      color: "gradient-gold",
    },
    {
      label: "Published News",
      value: String(c.publishedNews),
      caption: `${c.totalNews} total news items`,
      icon: Newspaper,
      color: "gradient-hero",
    },
    {
      label: "Gallery Images",
      value: String(c.publishedGalleryImages),
      caption: `${c.totalGalleryImages} total managed images`,
      icon: ImageIcon,
      color: "bg-secondary",
    },
    {
      label: "Pending Applications",
      value: String(c.pendingApplications),
      caption: `${c.totalApplications} applications total`,
      icon: ClipboardList,
      color: "gradient-gold",
    },
    {
      label: "Contact Inquiries",
      value: String(c.totalInquiries),
      caption: "Submitted through the public contact form",
      icon: Inbox,
      color: "gradient-blue",
    },
    {
      label: "Event Registrations",
      value: String(c.totalEventRegistrations),
      caption: "Organization event registrations",
      icon: ClipboardCheck,
      color: "bg-secondary",
    },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">Dashboard</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Live overview of PRBA records. Updated {formatDateTimeValue(report.generatedAt)}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reportQuery.refetch()}
            disabled={reportQuery.isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${reportQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </Button>
          <Button asChild size="sm">
            <Link to="/admin/reports">
              <BarChart3 className="h-4 w-4" aria-hidden="true" /> Full Reports
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border bg-card p-5">
            <div className="mb-3 flex justify-between">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${stat.color}`}>
                <stat.icon className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
            </div>
            <div className="font-display text-3xl text-foreground">{stat.value}</div>
            <div className="text-sm font-medium text-foreground/80">{stat.label}</div>
            <p className="mt-1 text-xs text-muted-foreground">{stat.caption}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-6 lg:col-span-2">
          <h2 className="mb-4 font-display text-xl text-foreground">Quick Actions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                to={action.href}
                className="group rounded-xl border border-border p-4 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <action.icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{action.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{action.description}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 font-display text-xl text-foreground">Recent Activity</h2>
          {report.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recent activity yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {report.recentActivity.slice(0, 8).map((activity, index) => (
                <li key={`${activity.type}-${activity.timestamp}-${index}`} className="py-3">
                  <p className="text-sm font-medium text-foreground">{activity.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {activity.type}
                    {activity.subtitle ? ` · ${activity.subtitle}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTimeValue(activity.timestamp)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
