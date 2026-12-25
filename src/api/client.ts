import { clearToken, getToken, setToken } from "../auth/token";
import type { AuthSessionsPayload } from "../types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly detail: string = ""
  ) {
    super(detail || code);
    this.name = "ApiError";
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export function getApiBase(): string {
  const runtime = window.__TLMC_CONFIG__?.apiBaseUrl;
  const envBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";
  return (runtime ?? envBase).replace(/\/+$/, "");
}

function buildUrl(path: string): string {
  const base = getApiBase();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

async function parseError(resp: Response): Promise<ApiError> {
  try {
    const data = (await resp.json()) as { error?: string; detail?: string };
    return new ApiError(resp.status, data.error || `http_${resp.status}`, data.detail || "");
  } catch {
    return new ApiError(resp.status, `http_${resp.status}`, resp.statusText);
  }
}

async function authorizedFetch(
  fullPath: string,
  init: Omit<RequestInit, "headers"> & { headers?: Record<string, string> } = {}
): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(buildUrl(fullPath), { ...init, headers });
  if (resp.status === 401) {
    clearToken();
    window.dispatchEvent(new Event("tlmc:unauthorized"));
    throw new ApiError(401, "unauthorized", "Session expired");
  }
  if (!resp.ok) {
    throw await parseError(resp);
  }
  return resp;
}

async function requestJson<T>(fullPath: string, method: HttpMethod, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const init: Omit<RequestInit, "headers"> & { headers: Record<string, string> } = {
    method,
    headers,
  };
  if (body !== undefined && method !== "GET") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const resp = await authorizedFetch(fullPath, init);
  return (await resp.json()) as T;
}

export async function login(key: string): Promise<void> {
  const resp = await fetch(buildUrl("/api/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ key }),
  });
  if (!resp.ok) {
    throw await parseError(resp);
  }
  const data = (await resp.json()) as { token: string };
  setToken(data.token);
}

export async function logout(): Promise<void> {
  const token = getToken();
  try {
    if (token) {
      await fetch(buildUrl("/api/auth/logout"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    clearToken();
    window.dispatchEvent(new Event("tlmc:unauthorized"));
  }
}

export async function checkSession(): Promise<boolean> {
  const token = getToken();
  if (!token) return false;
  const resp = await fetch(buildUrl("/api/auth/me"), {
    method: "GET",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (resp.status === 401) {
    clearToken();
    return false;
  }
  return resp.ok;
}

export async function api<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
  const clean = path.replace(/^\/+/, "");
  return requestJson<T>(`/api/v1/${clean}`, method, body);
}

export async function apiFetchBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  const clean = path.replace(/^\/+/, "");
  const resp = await authorizedFetch(`/api/v1/${clean}`, { method: "GET", signal });
  return await resp.blob();
}

export async function fetchSessions(): Promise<AuthSessionsPayload> {
  return requestJson<AuthSessionsPayload>("/api/auth/sessions", "GET");
}

export async function revokeSession(id: number): Promise<{ id: number; revoked: boolean }> {
  return requestJson<{ id: number; revoked: boolean }>(`/api/auth/sessions/${id}/revoke`, "POST");
}

export async function revokeOtherSessions(): Promise<{ revoked_count: number }> {
  return requestJson<{ revoked_count: number }>("/api/auth/sessions/revoke-others", "POST");
}

export async function fetchHealthz(): Promise<Response> {
  return fetch(buildUrl("/healthz"), { headers: { Accept: "application/json" } });
}
