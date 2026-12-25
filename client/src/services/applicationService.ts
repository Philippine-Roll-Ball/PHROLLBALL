import { apiClient } from "@/services/apiClient";
import type { PagedResult } from "@/services/playerService";

export type ApplicationType = "Organization" | "Player";
export type ApplicationStatus =
  | "Draft"
  | "Submitted"
  | "UnderReview"
  | "NeedsRevision"
  | "Approved"
  | "Rejected";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "Draft",
  "Submitted",
  "UnderReview",
  "NeedsRevision",
  "Approved",
  "Rejected",
];

export type ApplicationDocument = {
  documentID: number;
  documentType: string;
  originalFileName: string;
  contentType: string;
  byteSize: number;
  uploadedAt: string;
};

export type ApplicationSummary = {
  applicationID: number;
  type: ApplicationType | string;
  status: ApplicationStatus | string;
  applicantEmail: string;
  organizationID: number | null;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewRemarks: string | null;
  createdAt: string;
  updatedAt: string;
  documentCount: number;
};

export type OrganizationApplicationPayload = {
  organization: {
    name: string;
    acronym?: string | null;
    address: string;
    contactEmail: string;
    contactPhone: string;
    description?: string | null;
    logoUrl?: string | null;
  };
  representative: {
    firstName: string;
    middleName: string;
    lastName: string;
    suffix?: string | null;
    contactNumber: string;
    birthDate: string;
    address: string;
    sex: string;
    educationalAttainment: string;
    nationality: string;
    occupation: string;
    otherSports?: string[];
  };
};

export type PlayerApplicationPayload = {
  firstName: string;
  middleName: string;
  lastName: string;
  suffix?: string | null;
  contactNumber: string;
  birthDate: string;
  address: string;
  sex: string;
  educationalAttainment: string;
  profileImageUrl?: string | null;
  nationality: string;
  occupation: string;
  otherSports?: string[];
  organizationID?: number | null;
};

export type ApplicationPayload = OrganizationApplicationPayload | PlayerApplicationPayload;

export type ApplicationDetail = ApplicationSummary & {
  applicantUserID: string;
  payload: ApplicationPayload | Record<string, unknown>;
  documents: ApplicationDocument[];
};

export type ReviewDecision = "UnderReview" | "Approved" | "Rejected" | "NeedsRevision";

function authConfig(token?: string | null) {
  return token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
}

export async function createApplication(
  request: { type: ApplicationType; payload: ApplicationPayload; submit?: boolean },
  token?: string | null
): Promise<ApplicationDetail> {
  const { data } = await apiClient.post<ApplicationDetail>(
    "api/applications",
    {
      type: request.type,
      payload: request.payload,
      submit: Boolean(request.submit),
    },
    authConfig(token)
  );
  return data;
}

export async function listOwnApplications(token?: string | null): Promise<ApplicationSummary[]> {
  const { data } = await apiClient.get<ApplicationSummary[]>("api/applications", authConfig(token));
  return Array.isArray(data) ? data : [];
}

export async function getOwnApplication(
  id: number,
  token?: string | null
): Promise<ApplicationDetail> {
  const { data } = await apiClient.get<ApplicationDetail>(
    `api/applications/${id}`,
    authConfig(token)
  );
  return data;
}

export async function updateApplication(
  id: number,
  payload: ApplicationPayload,
  token?: string | null
): Promise<ApplicationDetail> {
  const { data } = await apiClient.put<ApplicationDetail>(
    `api/applications/${id}`,
    { payload },
    authConfig(token)
  );
  return data;
}

export async function submitApplication(
  id: number,
  token?: string | null
): Promise<ApplicationDetail> {
  const { data } = await apiClient.post<ApplicationDetail>(
    `api/applications/${id}/submit`,
    undefined,
    authConfig(token)
  );
  return data;
}

export async function uploadApplicationDocument(
  id: number,
  request: { file: File; documentType: string },
  token?: string | null
): Promise<ApplicationDocument> {
  const formData = new FormData();
  formData.append("File", request.file, request.file.name);
  formData.append("DocumentType", request.documentType);

  const { data } = await apiClient.post<ApplicationDocument>(
    `api/applications/${id}/documents`,
    formData,
    authConfig(token)
  );
  return data;
}

export async function deleteApplicationDocument(
  id: number,
  documentId: number,
  token?: string | null
): Promise<void> {
  await apiClient.delete(
    `api/applications/${id}/documents/${documentId}`,
    authConfig(token)
  );
}

export async function downloadApplicationDocument(
  id: number,
  documentId: number,
  token?: string | null
): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    `api/applications/${id}/documents/${documentId}/download`,
    {
      ...authConfig(token),
      responseType: "blob",
    }
  );
  return data;
}

export async function listApplicationsForReview(params?: {
  type?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PagedResult<ApplicationSummary>> {
  const { data } = await apiClient.get<PagedResult<ApplicationSummary>>(
    "api/applications/admin",
    {
      params: {
        type: params?.type || undefined,
        status: params?.status || undefined,
        search: params?.search || undefined,
        page: params?.page || 1,
        pageSize: params?.pageSize || 20,
      },
    }
  );

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: typeof data?.total === "number" ? data.total : 0,
    page: typeof data?.page === "number" ? data.page : params?.page || 1,
    pageSize: typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize || 20,
  };
}

export async function getApplicationForReview(id: number): Promise<ApplicationDetail> {
  const { data } = await apiClient.get<ApplicationDetail>(`api/applications/admin/${id}`);
  return data;
}

export async function reviewApplication(
  id: number,
  request: { decision: ReviewDecision; remarks?: string }
): Promise<ApplicationDetail> {
  const { data } = await apiClient.post<ApplicationDetail>(
    `api/applications/${id}/review`,
    {
      decision: request.decision,
      remarks: request.remarks ?? "",
    }
  );
  return data;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
