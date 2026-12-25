import { apiClient } from "@/services/apiClient";

export type PlayerRecord = {
  userID: string;
  email: string;
  fullName: string;
  firstName: string;
  middleName: string;
  lastName: string;
  suffix: string | null;
  contactNumber: string;
  birthDate: string;
  address: string;
  sex: string;
  educationalAttainment: string;
  profileImageUrl: string | null;
  nationality: string;
  occupation: string;
  otherSports: Array<string | null>;
  role: string;
  dateRegistered: string;
  playerNumber: string | null;
  membershipStatus: string | null;
  membershipExpiresAt: string | null;
  organizationID: number | null;
  organizationName: string | null;
  teamID: number | null;
  teamName: string | null;
};

export type UpdatePlayerPayload = {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  suffix?: string | null;
  contactNumber?: string;
  birthDate?: string;
  address?: string;
  sex?: string;
  educationalAttainment?: string;
  profileImageUrl?: string | null;
  nationality?: string;
  occupation?: string;
  otherSports?: Array<string | null>;
  organizationID?: number | null;
};

export type PagedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type PlayerListParams = {
  search?: string;
  organizationId?: number;
  teamId?: number;
  membershipStatus?: string;
  page?: number;
  pageSize?: number;
};

export async function listPlayers(params?: PlayerListParams): Promise<PagedResult<PlayerRecord>> {
  const { data } = await apiClient.get<PagedResult<PlayerRecord>>("api/players", {
    params: {
      search: params?.search || undefined,
      organizationId: params?.organizationId || undefined,
      teamId: params?.teamId || undefined,
      membershipStatus: params?.membershipStatus || undefined,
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

export async function getPlayer(id: string): Promise<PlayerRecord> {
  const { data } = await apiClient.get<PlayerRecord>(`api/players/${encodeURIComponent(id)}`);
  return data;
}

export async function updatePlayer(
  id: string,
  payload: UpdatePlayerPayload
): Promise<PlayerRecord> {
  const { data } = await apiClient.put<PlayerRecord>(
    `api/players/${encodeURIComponent(id)}`,
    payload
  );
  return data;
}
