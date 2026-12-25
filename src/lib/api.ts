import { getSessionToken } from "./session";

const API_URL = (import.meta.env.VITE_API_URL || "https://auralus-api.onrender.com").replace(
  /\/$/,
  "",
);

export const apiUrl = (path: string) => `${API_URL}/api/v1${path}`;

export const apiRootUrl = (path: string) => `${API_URL}${path}`;

export const isApiMediaUrl = (url: string) => url.startsWith(`${API_URL}/api/v1/`);

export const loginUrl = apiUrl("/auth/github/login");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  const token = getSessionToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.code ?? "unknown",
      data?.error?.message ?? response.statusText,
    );
  }
  return data as T;
}
