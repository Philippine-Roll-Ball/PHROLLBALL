import { apiClient } from "@/services/apiClient";
import type { PagedResult } from "@/services/playerService";

export type ContentStatus = "Draft" | "Published" | "Archived";

export type ContentOptionScope = {
  value: string;
  label: string;
  description: string;
};

export type StatisticSource = {
  value: string;
  label: string;
  description: string;
};

export type ContactChannelIconOption = {
  value: string;
  label: string;
};

export type ContactChannelDisplayTypeOption = {
  value: string;
  label: string;
};

export type ContentMeta = {
  statuses: string[];
  optionScopes: ContentOptionScope[];
  statisticSources: StatisticSource[];
  contactChannelIcons: ContactChannelIconOption[];
  contactChannelDisplayTypes: ContactChannelDisplayTypeOption[];
};

export type ContentOption = {
  optionID: number;
  scope: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ContentOptionPayload = {
  scope: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  color?: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type EventAdmin = {
  eventID: number;
  title: string;
  description: string | null;
  categoryID: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string | null;
  imageUrl: string | null;
  status: ContentStatus | string;
  publishedAt: string | null;
  registrationEnabled: boolean;
  registrationDeadline: string | null;
  duration: number | null;
  tournamentType: string | null;
  createdBy: string | null;
  updatedAt: string;
  registrationCount: number;
};

export type EventPayload = {
  title: string;
  description?: string | null;
  categoryID?: number | null;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  imageUrl?: string | null;
  status?: string;
  registrationEnabled: boolean;
  registrationDeadline?: string | null;
  duration?: number | null;
};

export type EventRegistrationPlayer = {
  userID: string;
  fullName: string;
  playerNumber: string | null;
};

export type EventRegistration = {
  registrationID: number;
  eventID: number;
  eventTitle: string;
  organizationID: number;
  organizationName: string;
  statusOptionID: number | null;
  statusName: string | null;
  statusColor: string | null;
  notes: string | null;
  registeredBy: string | null;
  registeredAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewRemarks: string | null;
  updatedAt: string;
  players: EventRegistrationPlayer[];
};

export type EventRegistrationPayload = {
  organizationID?: number | null;
  playerUserIDs?: string[];
  notes?: string | null;
};

export type NewsAdmin = {
  id: number;
  headline: string;
  excerpt: string | null;
  body: string;
  imageUrl: string | null;
  categoryID: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  status: ContentStatus | string;
  publishedAt: string | null;
  author: string | null;
  createdBy: string | null;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewsPayload = {
  headline: string;
  excerpt?: string | null;
  body: string;
  imageUrl?: string | null;
  categoryID?: number | null;
  status?: string;
  publishedAt?: string | null;
  author?: string | null;
  isFeatured: boolean;
};

export type GalleryItem = {
  imageID: number;
  title: string;
  caption: string | null;
  altText: string;
  imageUrl: string;
  categoryID: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  status: ContentStatus | string;
  publishedAt: string | null;
  sortOrder: number;
  contentType: string | null;
  byteSize: number;
  uploadedBy: string | null;
  uploadedAt: string;
  updatedAt: string;
};

export type GalleryUpdatePayload = {
  title: string;
  caption?: string | null;
  altText: string;
  imageUrl?: string | null;
  categoryID?: number | null;
  status?: string;
  sortOrder: number;
};

export type PublicStatisticAdmin = {
  statisticID: number;
  label: string;
  description: string | null;
  source: string;
  sourceLabel: string;
  customValue: string | null;
  suffix: string | null;
  icon: string | null;
  sortOrder: number;
  status: ContentStatus | string;
  publishedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedValue: string;
};

export type PublicStatisticPayload = {
  label: string;
  description?: string | null;
  source: string;
  customValue?: string | null;
  suffix?: string | null;
  icon?: string | null;
  sortOrder: number;
  status?: string;
};

export type ContactChannelAdmin = {
  channelID: number;
  label: string;
  value: string;
  link: string | null;
  icon: string | null;
  displayType: string;
  sortOrder: number;
  status: ContentStatus | string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContactChannelPayload = {
  label: string;
  value: string;
  link?: string | null;
  icon?: string | null;
  displayType: string;
  sortOrder: number;
  status?: string;
};

export type ContactInquiryAdmin = {
  inquiryID: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  statusOptionID: number | null;
  statusName: string | null;
  statusColor: string | null;
  adminNotes: string | null;
  handledBy: string | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContactInquiryStatusCount = {
  optionID: number | null;
  label: string;
  color: string | null;
  count: number;
};

export type ContactInquiryListResponse = {
  items: ContactInquiryAdmin[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: ContactInquiryStatusCount[];
};

export type ContactInquiryUpdatePayload = {
  statusOptionID?: number | null;
  adminNotes?: string | null;
};

export async function getContentMeta(): Promise<ContentMeta> {
  const { data } = await apiClient.get<ContentMeta>("api/content/meta");
  return {
    statuses: Array.isArray(data?.statuses) ? data.statuses : ["Draft", "Published", "Archived"],
    optionScopes: Array.isArray(data?.optionScopes) ? data.optionScopes : [],
    statisticSources: Array.isArray(data?.statisticSources) ? data.statisticSources : [],
    contactChannelIcons: Array.isArray(data?.contactChannelIcons) ? data.contactChannelIcons : [],
    contactChannelDisplayTypes: Array.isArray(data?.contactChannelDisplayTypes)
      ? data.contactChannelDisplayTypes
      : [],
  };
}

// Content options
export async function listContentOptions(scope?: string): Promise<ContentOption[]> {
  const { data } = await apiClient.get<ContentOption[]>("api/content/options", {
    params: { scope: scope || undefined },
  });
  return Array.isArray(data) ? data : [];
}

export async function createContentOption(payload: ContentOptionPayload): Promise<ContentOption> {
  const { data } = await apiClient.post<ContentOption>("api/content/options", payload);
  return data;
}

export async function updateContentOption(
  id: number,
  payload: ContentOptionPayload
): Promise<ContentOption> {
  const { data } = await apiClient.put<ContentOption>(`api/content/options/${id}`, payload);
  return data;
}

export async function deleteContentOption(id: number): Promise<void> {
  await apiClient.delete(`api/content/options/${id}`);
}

// Events
export async function listContentEvents(params?: {
  status?: string;
  categoryId?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PagedResult<EventAdmin>> {
  const { data } = await apiClient.get<PagedResult<EventAdmin>>("api/content/events", {
    params: {
      status: params?.status || undefined,
      categoryId: params?.categoryId || undefined,
      search: params?.search || undefined,
      page: params?.page || 1,
      pageSize: params?.pageSize || 20,
    },
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: typeof data?.total === "number" ? data.total : 0,
    page: typeof data?.page === "number" ? data.page : params?.page || 1,
    pageSize: typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize || 20,
  };
}

export async function createContentEvent(payload: EventPayload): Promise<EventAdmin> {
  const { data } = await apiClient.post<EventAdmin>("api/content/events", payload);
  return data;
}

export async function updateContentEvent(id: number, payload: EventPayload): Promise<EventAdmin> {
  const { data } = await apiClient.put<EventAdmin>(`api/content/events/${id}`, payload);
  return data;
}

export async function updateContentEventStatus(id: number, status: string): Promise<EventAdmin> {
  const { data } = await apiClient.patch<EventAdmin>(`api/content/events/${id}/status`, { status });
  return data;
}

export async function deleteContentEvent(id: number): Promise<void> {
  await apiClient.delete(`api/content/events/${id}`);
}

// Event registrations
export async function listEventRegistrations(params?: {
  eventId?: number;
  statusOptionId?: number;
  search?: string;
}): Promise<EventRegistration[]> {
  const { data } = await apiClient.get<EventRegistration[]>("api/events/registrations", {
    params: {
      eventId: params?.eventId || undefined,
      statusOptionId: params?.statusOptionId || undefined,
      search: params?.search || undefined,
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function createEventRegistration(
  eventId: number,
  payload: EventRegistrationPayload
): Promise<EventRegistration> {
  const { data } = await apiClient.post<EventRegistration>(
    `api/events/${eventId}/registrations`,
    payload
  );
  return data;
}

export async function updateEventRegistrationStatus(
  registrationId: number,
  payload: { statusOptionID?: number | null; reviewRemarks?: string | null }
): Promise<EventRegistration> {
  const { data } = await apiClient.patch<EventRegistration>(
    `api/events/registrations/${registrationId}/status`,
    payload
  );
  return data;
}

export async function deleteEventRegistration(registrationId: number): Promise<void> {
  await apiClient.delete(`api/events/registrations/${registrationId}`);
}

// News
export async function listContentNews(params?: {
  status?: string;
  categoryId?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PagedResult<NewsAdmin>> {
  const { data } = await apiClient.get<PagedResult<NewsAdmin>>("api/content/news", {
    params: {
      status: params?.status || undefined,
      categoryId: params?.categoryId || undefined,
      search: params?.search || undefined,
      page: params?.page || 1,
      pageSize: params?.pageSize || 20,
    },
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: typeof data?.total === "number" ? data.total : 0,
    page: typeof data?.page === "number" ? data.page : params?.page || 1,
    pageSize: typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize || 20,
  };
}

export async function createContentNews(payload: NewsPayload): Promise<NewsAdmin> {
  const { data } = await apiClient.post<NewsAdmin>("api/content/news", payload);
  return data;
}

export async function updateContentNews(id: number, payload: NewsPayload): Promise<NewsAdmin> {
  const { data } = await apiClient.put<NewsAdmin>(`api/content/news/${id}`, payload);
  return data;
}

export async function updateContentNewsStatus(id: number, status: string): Promise<NewsAdmin> {
  const { data } = await apiClient.patch<NewsAdmin>(`api/content/news/${id}/status`, { status });
  return data;
}

export async function deleteContentNews(id: number): Promise<void> {
  await apiClient.delete(`api/content/news/${id}`);
}

// Gallery
export async function listContentGallery(params?: {
  status?: string;
  categoryId?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PagedResult<GalleryItem>> {
  const { data } = await apiClient.get<PagedResult<GalleryItem>>("api/content/gallery", {
    params: {
      status: params?.status || undefined,
      categoryId: params?.categoryId || undefined,
      search: params?.search || undefined,
      page: params?.page || 1,
      pageSize: params?.pageSize || 50,
    },
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: typeof data?.total === "number" ? data.total : 0,
    page: typeof data?.page === "number" ? data.page : params?.page || 1,
    pageSize: typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize || 50,
  };
}

export async function uploadContentGalleryImage(formData: FormData): Promise<GalleryItem> {
  const { data } = await apiClient.post<GalleryItem>("api/content/gallery", formData);
  return data;
}

export async function updateContentGalleryImage(
  id: number,
  payload: GalleryUpdatePayload
): Promise<GalleryItem> {
  const { data } = await apiClient.put<GalleryItem>(`api/content/gallery/${id}`, payload);
  return data;
}

export async function updateContentGalleryStatus(id: number, status: string): Promise<GalleryItem> {
  const { data } = await apiClient.patch<GalleryItem>(`api/content/gallery/${id}/status`, {
    status,
  });
  return data;
}

export async function deleteContentGalleryImage(id: number): Promise<void> {
  await apiClient.delete(`api/content/gallery/${id}`);
}

export async function uploadContentImage(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  const { data } = await apiClient.post<{ url: string }>("api/content/media", formData);
  return data;
}

// Public statistics
export async function listContentStats(): Promise<PublicStatisticAdmin[]> {
  const { data } = await apiClient.get<PublicStatisticAdmin[]>("api/content/stats");
  return Array.isArray(data) ? data : [];
}

export async function createContentStatistic(
  payload: PublicStatisticPayload
): Promise<PublicStatisticAdmin> {
  const { data } = await apiClient.post<PublicStatisticAdmin>("api/content/stats", payload);
  return data;
}

export async function updateContentStatistic(
  id: number,
  payload: PublicStatisticPayload
): Promise<PublicStatisticAdmin> {
  const { data } = await apiClient.put<PublicStatisticAdmin>(`api/content/stats/${id}`, payload);
  return data;
}

export async function updateContentStatisticStatus(
  id: number,
  status: string
): Promise<PublicStatisticAdmin> {
  const { data } = await apiClient.patch<PublicStatisticAdmin>(`api/content/stats/${id}/status`, {
    status,
  });
  return data;
}

export async function deleteContentStatistic(id: number): Promise<void> {
  await apiClient.delete(`api/content/stats/${id}`);
}

// Contact channels
export async function listContentContactChannels(): Promise<ContactChannelAdmin[]> {
  const { data } = await apiClient.get<ContactChannelAdmin[]>("api/content/contact-channels");
  return Array.isArray(data) ? data : [];
}

export async function createContentContactChannel(
  payload: ContactChannelPayload
): Promise<ContactChannelAdmin> {
  const { data } = await apiClient.post<ContactChannelAdmin>("api/content/contact-channels", payload);
  return data;
}

export async function updateContentContactChannel(
  id: number,
  payload: ContactChannelPayload
): Promise<ContactChannelAdmin> {
  const { data } = await apiClient.put<ContactChannelAdmin>(
    `api/content/contact-channels/${id}`,
    payload
  );
  return data;
}

export async function updateContentContactChannelStatus(
  id: number,
  status: string
): Promise<ContactChannelAdmin> {
  const { data } = await apiClient.patch<ContactChannelAdmin>(
    `api/content/contact-channels/${id}/status`,
    { status }
  );
  return data;
}

export async function deleteContentContactChannel(id: number): Promise<void> {
  await apiClient.delete(`api/content/contact-channels/${id}`);
}

// Contact inquiries
export async function listContactInquiries(params?: {
  statusOptionId?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<ContactInquiryListResponse> {
  const { data } = await apiClient.get<ContactInquiryListResponse>("api/content/inquiries", {
    params: {
      statusOptionId: params?.statusOptionId || undefined,
      search: params?.search || undefined,
      page: params?.page || 1,
      pageSize: params?.pageSize || 20,
    },
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: typeof data?.total === "number" ? data.total : 0,
    page: typeof data?.page === "number" ? data.page : params?.page || 1,
    pageSize: typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize || 20,
    statusCounts: Array.isArray(data?.statusCounts) ? data.statusCounts : [],
  };
}

export async function updateContactInquiry(
  id: number,
  payload: ContactInquiryUpdatePayload
): Promise<ContactInquiryAdmin> {
  const { data } = await apiClient.patch<ContactInquiryAdmin>(`api/content/inquiries/${id}`, payload);
  return data;
}

export async function deleteContactInquiry(id: number): Promise<void> {
  await apiClient.delete(`api/content/inquiries/${id}`);
}
