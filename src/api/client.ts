import { clearToken, getToken, setToken } from "../auth/token";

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

export async function api<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const init: RequestInit = { method, headers };
  if (body !== undefined && method !== "GET") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const clean = path.replace(/^\/+/, "");
  const resp = await fetch(buildUrl(`/api/v1/${clean}`), init);
  if (resp.status === 401) {
    clearToken();
    window.dispatchEvent(new Event("tlmc:unauthorized"));
    throw new ApiError(401, "unauthorized", "Session expired");
  }
  if (!resp.ok) {
    throw await parseError(resp);
  }
  return (await resp.json()) as T;
}

export async function fetchHealthz(): Promise<Response> {
  return fetch(buildUrl("/healthz"), { headers: { Accept: "application/json" } });
}
