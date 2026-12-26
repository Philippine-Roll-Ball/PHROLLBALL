import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  Calendar,
  ClipboardList,
  Image as ImageIcon,
  Inbox,
  Newspaper,
  RefreshCw,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getReportSummary, type ReportGroup } from "@/services/reportService";
import { formatDateTimeValue } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, LoadingPanel } from "@/pages/admintab/content/shared";

function BreakdownTable({ title, groups }: { title: string; groups: ReportGroup[] }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="font-display text-lg text-foreground">{title}</h3>
      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No data available.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {groups.map((group) => (
            <li key={group.key ?? group.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                {group.color && (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: group.color.startsWith("#") ? group.color : undefined }}
                    aria-hidden="true"
                  />
                )}
                {group.label}
              </span>
              <span className="font-semibold text-foreground">{group.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  caption,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  caption: string;
  icon: typeof Users;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="font-display text-3xl text-foreground">{value}</div>
      <div className="text-sm font-medium text-foreground/80">{label}</div>
      <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
    </div>
  );
}

export default function Reports() {
  const reportQuery = useQuery({
    queryKey: ["report-summary"],
    queryFn: getReportSummary,
  });

  if (reportQuery.isLoading) {
    return (
      <div className="p-4 sm:p-6">
        <LoadingPanel label="Loading reports..." />
      </div>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <div className="p-4 sm:p-6">
        <ErrorPanel
          message={getApiErrorMessage(reportQuery.error, "Unable to load reports.")}
          onRetry={() => void reportQuery.refetch()}
        />
      </div>
    );
  }

  const report = reportQuery.data;
  const c = report.counts;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">Reports &amp; Analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Live aggregates from the PRBA system of record. Generated {formatDateTimeValue(report.generatedAt)}.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void reportQuery.refetch()}
          disabled={reportQuery.isFetching}
          className="w-full sm:w-auto"
        >
          <RefreshCw className={`h-4 w-4 ${reportQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh report
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Organizations" value={c.totalOrganizations} caption={`${c.approvedOrganizations} approved · ${c.pendingOrganizations} pending`} icon={Building2} />
        <MetricCard label="Players" value={c.totalPlayers} caption={`${c.activeMemberships} active · ${c.expiredMemberships} expired memberships`} icon={Users} />
        <MetricCard label="Coaches" value={c.totalCoaches} caption={`${c.totalTeams} team(s) recorded`} icon={Users} />
        <MetricCard label="Events" value={c.totalEvents} caption={`${c.publishedEvents} published · ${c.upcomingEvents} upcoming`} icon={Calendar} />
        <MetricCard label="News" value={c.totalNews} caption={`${c.publishedNews} published`} icon={Newspaper} />
        <MetricCard label="Gallery Images" value={c.totalGalleryImages} caption={`${c.publishedGalleryImages} published`} icon={ImageIcon} />
        <MetricCard label="Applications" value={c.totalApplications} caption={`${c.pendingApplications} pending review`} icon={ClipboardList} />
        <MetricCard label="Contact Inquiries" value={c.totalInquiries} caption={`${c.totalEventRegistrations} event registration(s)`} icon={Inbox} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BreakdownTable title="Organizations by status" groups={report.organizationsByStatus} />
        <BreakdownTable title="Applications by status" groups={report.applicationsByStatus} />
        <BreakdownTable title="Inquiries by status" groups={report.inquiriesByStatus} />
        <BreakdownTable title="Events by status" groups={report.eventsByStatus} />
        <BreakdownTable title="News by status" groups={report.newsByStatus} />
        <BreakdownTable title="Event registrations by status" groups={report.eventRegistrationsByStatus} />
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="flex items-center gap-2 font-display text-lg text-foreground">
          <Activity className="h-5 w-5 text-primary" aria-hidden="true" /> Recent activity
        </h3>
        {report.recentActivity.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No recent activity yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {report.recentActivity.map((activity, index) => (
              <li key={`${activity.type}-${activity.timestamp}-${index}`} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    <span className="mr-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {activity.type}
                    </span>
                    {activity.title}
                  </p>
                  {activity.subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{activity.subtitle}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  {activity.status && <span className="rounded-full bg-muted px-2 py-0.5">{activity.status}</span>}
                  <span>{formatDateTimeValue(activity.timestamp)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
