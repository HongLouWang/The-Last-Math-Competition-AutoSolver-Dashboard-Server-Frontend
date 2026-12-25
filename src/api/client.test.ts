import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  api,
  apiFetchBlob,
  fetchSessions,
  revokeOtherSessions,
  revokeSession,
} from "./client";
import { getToken, setToken } from "../auth/token";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  delete window.__TLMC_CONFIG__;
});

describe("api client", () => {
  it("sends Bearer token to API_BASE/api/v1/<path>", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ effective_pause: "none" }), { status: 200 })
    );

    const out = await api<{ effective_pause: string }>("GET", "status");
    expect(out.effective_pause).toBe("none");
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/status",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer t1" }),
      })
    );
  });

  it("clears token and dispatches tlmc:unauthorized on 401", async () => {
    setToken("t1");
    const listener = vi.fn();
    window.addEventListener("tlmc:unauthorized", listener);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));

    await expect(api("GET", "status")).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("tlmc:unauthorized", listener);
  });

  it("supports DELETE with JSON body and Authorization Bearer header", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ removed: "glm-1" }), { status: 200 })
    );

    const out = await api<{ removed: string }>("DELETE", "accounts/glm-1", { force: false });
    expect(out.removed).toBe("glm-1");
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/accounts/glm-1",
      expect.objectContaining({
        method: "DELETE",
        headers: expect.objectContaining({
          Authorization: "Bearer t1",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ force: false }),
      })
    );
  });

  it("apiFetchBlob sends GET with Bearer token, returns Blob, and handles 401", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(pdfBytes, {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      })
    );

    const controller = new AbortController();
    const blob = await apiFetchBlob(
      "tasks/00000000-0000-0000-0000-000000000001/artifacts/pdf?source=workspace",
      controller.signal
    );
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBe(4);
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/tasks/00000000-0000-0000-0000-000000000001/artifacts/pdf?source=workspace",
      expect.objectContaining({
        method: "GET",
        signal: controller.signal,
        headers: expect.objectContaining({ Authorization: "Bearer t1" }),
      })
    );

    const listener = vi.fn();
    window.addEventListener("tlmc:unauthorized", listener);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })
    );
    await expect(
      apiFetchBlob("tasks/00000000-0000-0000-0000-000000000001/artifacts/pdf?source=workspace")
    ).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("tlmc:unauthorized", listener);
  });

  it("fetchSessions hits /api/auth/sessions with Bearer and handles 401 and API errors", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 1,
              created_at: "2026-01-01T00:00:00Z",
              last_seen_at: "2026-01-01T00:05:00Z",
              expires_at: "2026-01-31T00:00:00Z",
              ip: "127.0.0.1",
              revoked: false,
              is_current: true,
            },
          ],
        }),
        { status: 200 }
      )
    );

    const res = await fetchSessions();
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe(1);
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/auth/sessions",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer t1" }),
      })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "forbidden", detail: "denied" }), { status: 403 })
    );
    await expect(fetchSessions()).rejects.toMatchObject({
      status: 403,
      code: "forbidden",
      detail: "denied",
    });

    const listener = vi.fn();
    window.addEventListener("tlmc:unauthorized", listener);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })
    );
    await expect(fetchSessions()).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("tlmc:unauthorized", listener);
  });

  it("revokeSession hits /api/auth/sessions/<id>/revoke with POST and handles errors", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: 2, revoked: true }), { status: 200 })
    );

    const res = await revokeSession(2);
    expect(res).toEqual({ id: 2, revoked: true });
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/auth/sessions/2/revoke",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer t1" }),
      })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "not_found", detail: "session not found" }), { status: 404 })
    );
    await expect(revokeSession(2)).rejects.toMatchObject({
      status: 404,
      code: "not_found",
      detail: "session not found",
    });

    const listener = vi.fn();
    window.addEventListener("tlmc:unauthorized", listener);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })
    );
    await expect(revokeSession(2)).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("tlmc:unauthorized", listener);
  });

  it("revokeOtherSessions hits /api/auth/sessions/revoke-others with POST and handles errors", async () => {
    window.__TLMC_CONFIG__ = { apiBaseUrl: "https://api.example.com" };
    setToken("t1");
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ revoked_count: 3 }), { status: 200 })
    );

    const res = await revokeOtherSessions();
    expect(res).toEqual({ revoked_count: 3 });
    expect(spy).toHaveBeenCalledWith(
      "https://api.example.com/api/auth/sessions/revoke-others",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer t1" }),
      })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "server_error", detail: "db error" }), { status: 500 })
    );
    await expect(revokeOtherSessions()).rejects.toMatchObject({
      status: 500,
      code: "server_error",
      detail: "db error",
    });

    const listener = vi.fn();
    window.addEventListener("tlmc:unauthorized", listener);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })
    );
    await expect(revokeOtherSessions()).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("tlmc:unauthorized", listener);
  });
});
