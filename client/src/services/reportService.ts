import { apiClient } from "@/services/apiClient";

export type ReportGroup = {
  key: string | null;
  label: string;
  color: string | null;
  count: number;
};

export type RecentActivity = {
  type: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  timestamp: string;
};

export type ReportCounts = {
  totalOrganizations: number;
  approvedOrganizations: number;
  pendingOrganizations: number;
  totalPlayers: number;
  activeMemberships: number;
  expiredMemberships: number;
  totalCoaches: number;
  totalTeams: number;
  totalEvents: number;
  publishedEvents: number;
  upcomingEvents: number;
  totalNews: number;
  publishedNews: number;
  totalGalleryImages: number;
  publishedGalleryImages: number;
  totalApplications: number;
  pendingApplications: number;
  totalInquiries: number;
  totalEventRegistrations: number;
};

export type ReportSummary = {
  generatedAt: string;
  counts: ReportCounts;
  organizationsByStatus: ReportGroup[];
  applicationsByStatus: ReportGroup[];
  inquiriesByStatus: ReportGroup[];
  eventsByStatus: ReportGroup[];
  newsByStatus: ReportGroup[];
  eventRegistrationsByStatus: ReportGroup[];
  recentActivity: RecentActivity[];
};

export async function getReportSummary(): Promise<ReportSummary> {
  const { data } = await apiClient.get<ReportSummary>("api/reports/summary");
  return {
    generatedAt: data?.generatedAt ?? new Date().toISOString(),
    counts: {
      totalOrganizations: data?.counts?.totalOrganizations ?? 0,
      approvedOrganizations: data?.counts?.approvedOrganizations ?? 0,
      pendingOrganizations: data?.counts?.pendingOrganizations ?? 0,
      totalPlayers: data?.counts?.totalPlayers ?? 0,
      activeMemberships: data?.counts?.activeMemberships ?? 0,
      expiredMemberships: data?.counts?.expiredMemberships ?? 0,
      totalCoaches: data?.counts?.totalCoaches ?? 0,
      totalTeams: data?.counts?.totalTeams ?? 0,
      totalEvents: data?.counts?.totalEvents ?? 0,
      publishedEvents: data?.counts?.publishedEvents ?? 0,
      upcomingEvents: data?.counts?.upcomingEvents ?? 0,
      totalNews: data?.counts?.totalNews ?? 0,
      publishedNews: data?.counts?.publishedNews ?? 0,
      totalGalleryImages: data?.counts?.totalGalleryImages ?? 0,
      publishedGalleryImages: data?.counts?.publishedGalleryImages ?? 0,
      totalApplications: data?.counts?.totalApplications ?? 0,
      pendingApplications: data?.counts?.pendingApplications ?? 0,
      totalInquiries: data?.counts?.totalInquiries ?? 0,
      totalEventRegistrations: data?.counts?.totalEventRegistrations ?? 0,
    },
    organizationsByStatus: Array.isArray(data?.organizationsByStatus)
      ? data.organizationsByStatus
      : [],
    applicationsByStatus: Array.isArray(data?.applicationsByStatus)
      ? data.applicationsByStatus
      : [],
    inquiriesByStatus: Array.isArray(data?.inquiriesByStatus) ? data.inquiriesByStatus : [],
    eventsByStatus: Array.isArray(data?.eventsByStatus) ? data.eventsByStatus : [],
    newsByStatus: Array.isArray(data?.newsByStatus) ? data.newsByStatus : [],
    eventRegistrationsByStatus: Array.isArray(data?.eventRegistrationsByStatus)
      ? data.eventRegistrationsByStatus
      : [],
    recentActivity: Array.isArray(data?.recentActivity) ? data.recentActivity : [],
  };
}
