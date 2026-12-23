import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "./client";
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
});
