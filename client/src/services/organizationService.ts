import { apiClient } from "@/services/apiClient";

export type OrganizationStatus = "Pending" | "Approved" | "Rejected" | "Inactive";

export type Organization = {
  organizationID: number;
  name: string;
  acronym: string | null;
  address: string;
  contactEmail: string;
  contactPhone: string;
  description: string | null;
  logoUrl: string | null;
  status: OrganizationStatus | string;
  createdAt: string;
  updatedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
};

export type PublicOrganization = {
  organizationID: number;
  name: string;
  acronym: string | null;
  address: string;
  contactEmail: string;
  contactPhone: string;
  description: string | null;
  logoUrl: string | null;
};

export type OrganizationPayload = {
  name: string;
  acronym?: string | null;
  address: string;
  contactEmail: string;
  contactPhone: string;
  description?: string | null;
  logoUrl?: string | null;
  status?: string;
};

export const ORGANIZATION_STATUSES: OrganizationStatus[] = [
  "Pending",
  "Approved",
  "Rejected",
  "Inactive",
];

export async function listOrganizations(params?: {
  status?: string;
  search?: string;
}): Promise<Organization[]> {
  const { data } = await apiClient.get<Organization[]>("api/organizations", {
    params: {
      status: params?.status || undefined,
      search: params?.search || undefined,
    },
  });
  return Array.isArray(data) ? data : [];
}

export async function getOrganization(id: number): Promise<Organization> {
  const { data } = await apiClient.get<Organization>(`api/organizations/${id}`);
  return data;
}

export async function createOrganization(payload: OrganizationPayload): Promise<Organization> {
  const { data } = await apiClient.post<Organization>("api/organizations", payload);
  return data;
}

export async function updateOrganization(
  id: number,
  payload: OrganizationPayload
): Promise<Organization> {
  const { data } = await apiClient.put<Organization>(`api/organizations/${id}`, payload);
  return data;
}

export async function updateOrganizationStatus(
  id: number,
  status: string
): Promise<Organization> {
  const { data } = await apiClient.patch<Organization>(`api/organizations/${id}/status`, {
    status,
  });
  return data;
}

export async function listPublicOrganizations(): Promise<PublicOrganization[]> {
  const { data } = await apiClient.get<PublicOrganization[]>("api/public/organizations");
  return Array.isArray(data) ? data : [];
}
