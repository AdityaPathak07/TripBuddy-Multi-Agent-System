import type {
  AuthResponse,
  TripCreatePayload,
  TripDetail,
  TripSummary,
  TripUpdatePayload,
  UserPublic,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const TOKEN_STORAGE_KEY = "tripbuddy_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") {
    return;
  }
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string | null,
): Promise<T> {
  const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail =
      (data && typeof data.detail === "string" && data.detail) ||
      (data && typeof data.error === "string" && data.error) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(detail, response.status);
  }

  return data as T;
}

export const authApi = {
  register(payload: { name: string; email: string; password: string }) {
    return apiRequest<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return apiRequest<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  me(token?: string) {
    return apiRequest<UserPublic>("/api/auth/me", { method: "GET" }, token);
  },
};

export const tripsApi = {
  list() {
    return apiRequest<TripSummary[]>("/api/trips", { method: "GET" });
  },
  create(payload: TripCreatePayload) {
    return apiRequest<TripDetail>("/api/trips", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  get(tripId: string) {
    return apiRequest<TripDetail>(`/api/trips/${tripId}`, { method: "GET" });
  },
  update(tripId: string, payload: TripUpdatePayload) {
    return apiRequest<TripDetail>(`/api/trips/${tripId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  remove(tripId: string) {
    return apiRequest<{ success: boolean; deleted_id: string }>(
      `/api/trips/${tripId}`,
      { method: "DELETE" },
    );
  },
  approve(tripId: string, payload: { approved: boolean; feedback: string }) {
    return apiRequest<TripDetail>(`/api/trips/${tripId}/approve`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
