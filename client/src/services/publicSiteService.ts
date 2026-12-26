import { apiClient } from "@/services/apiClient";
import type { PublicOrganization } from "@/services/organizationService";

export type PublicEvent = {
  eventID: number;
  title: string;
  description: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  imageUrl: string | null;
  publishedAt: string | null;
  registrationEnabled: boolean;
  registrationDeadline: string | null;
  isUpcoming: boolean;
};

export type PublicNews = {
  id: number;
  headline: string;
  excerpt: string | null;
  body: string | null;
  imageUrl: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  publishedAt: string | null;
  author: string | null;
  isFeatured: boolean;
};

export type PublicGalleryImage = {
  imageID: number;
  imageUrl: string;
  title: string;
  caption: string | null;
  altText: string;
  categoryName: string | null;
  uploadedAt: string;
};

export type PublicStatistic = {
  statisticID: number;
  label: string;
  description: string | null;
  source: string;
  value: string;
  suffix: string | null;
  icon: string | null;
  sortOrder: number;
};

export type PublicStatsResponse = {
  generatedAt: string;
  counts: {
    organizations: number;
    approvedOrganizations: number;
    players: number;
    coaches: number;
    events: number;
    upcomingEvents: number;
    news: number;
    galleryImages: number;
    activeMemberships: number;
  };
  statistics: PublicStatistic[];
};

export type PublicContactChannel = {
  channelID: number;
  label: string;
  value: string;
  link: string | null;
  icon: string | null;
  displayType: string;
  sortOrder: number;
};

export type ContactInquiryPayload = {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  website?: string;
};

export async function listPublicEvents(params?: {
  categoryId?: number;
  search?: string;
}): Promise<PublicEvent[]> {
  const { data } = await apiClient.get<PublicEvent[]>("api/events", {
    params: {
      categoryId: params?.categoryId || undefined,
      search: params?.search || undefined,
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function getPublicEvent(id: number): Promise<PublicEvent> {
  const { data } = await apiClient.get<PublicEvent>(`api/events/${id}`);
  return data;
}

export async function listPublicNews(params?: {
  categoryId?: number;
  search?: string;
}): Promise<PublicNews[]> {
  const { data } = await apiClient.get<{ result?: PublicNews[] }>("api/news", {
    params: {
      categoryId: params?.categoryId || undefined,
      search: params?.search || undefined,
    },
  });
  return Array.isArray(data?.result) ? data.result : [];
}

export async function getPublicNews(id: number): Promise<PublicNews> {
  const { data } = await apiClient.get<{ result?: PublicNews }>(`api/news/${id}`);
  if (!data?.result) throw new Error("News article not found.");
  return data.result;
}

export async function listPublicGallery(): Promise<PublicGalleryImage[]> {
  const { data } = await apiClient.get<PublicGalleryImage[]>("api/gallery");
  return Array.isArray(data) ? data : [];
}

export async function getPublicStats(): Promise<PublicStatsResponse> {
  const { data } = await apiClient.get<PublicStatsResponse>("api/public/stats");
  return {
    generatedAt: data?.generatedAt ?? new Date().toISOString(),
    counts: {
      organizations: data?.counts?.organizations ?? 0,
      approvedOrganizations: data?.counts?.approvedOrganizations ?? 0,
      players: data?.counts?.players ?? 0,
      coaches: data?.counts?.coaches ?? 0,
      events: data?.counts?.events ?? 0,
      upcomingEvents: data?.counts?.upcomingEvents ?? 0,
      news: data?.counts?.news ?? 0,
      galleryImages: data?.counts?.galleryImages ?? 0,
      activeMemberships: data?.counts?.activeMemberships ?? 0,
    },
    statistics: Array.isArray(data?.statistics) ? data.statistics : [],
  };
}

export async function listPublicContactChannels(): Promise<PublicContactChannel[]> {
  const { data } = await apiClient.get<PublicContactChannel[]>("api/public/contact-channels");
  return Array.isArray(data) ? data : [];
}

export async function submitContactInquiry(
  payload: ContactInquiryPayload
): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>("api/contact/inquiries", payload);
  return data;
}

export async function listPublicOrganizations(): Promise<PublicOrganization[]> {
  const { data } = await apiClient.get<PublicOrganization[]>("api/public/organizations");
  return Array.isArray(data) ? data : [];
}
