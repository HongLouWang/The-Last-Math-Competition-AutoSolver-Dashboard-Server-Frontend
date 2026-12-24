import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setToken } from "../auth/token";
import {
  resetResourceCacheForTests,
  setGlobalAutoPoll,
  useGlobalAutoPoll,
  useResource,
} from "./useResource";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useResource SWR & 503/504 stale retention", () => {
  it("shows initialLoading only before first snapshot, then revalidates silently and retains stale data on 504", async () => {
    setToken("tok-1");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ count: 10 }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "timeout", detail: "control channel timeout" }), { status: 504 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ count: 11 }), { status: 200 }));

    const { result } = renderHook(() => useResource<{ count: number }>("status"));
    expect(result.current.initialLoading).toBe(true);
    expect(result.current.isRefreshing).toBe(false);

    await waitFor(() => expect(result.current.data).toEqual({ count: 10 }));
    expect(result.current.initialLoading).toBe(false);
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.isStaleError).toBe(false);
    expect(result.current.lastUpdatedAt).not.toBeNull();

    // Reload hits 504 -> must retain { count: 10 } and flag isStaleError = true
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.isStaleError).toBe(true));
    expect(result.current.data).toEqual({ count: 10 });
    expect(result.current.error?.status).toBe(504);

    // Next reload recovers -> clears error and updates data to { count: 11 }
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toEqual({ count: 11 }));
    expect(result.current.isStaleError).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("clears previous path data immediately when path changes so stale entity data is not shown", async () => {
    setToken("tok-1");
    let resolveSecond!: (resp: Response) => void;
    const secondPromise = new Promise<Response>((resolve) => {
      resolveSecond = resolve;
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "00000000001" }), { status: 200 }))
      .mockReturnValueOnce(secondPromise);

    const { result, rerender } = renderHook(
      ({ path }) => useResource<{ id: string }>(path),
      { initialProps: { path: "problems/00000000001" } }
    );

    await waitFor(() => expect(result.current.data).toEqual({ id: "00000000001" }));

    // Navigate to another problem -> must immediately clear problem 1's data and enter initialLoading
    rerender({ path: "problems/00000000002" });
    expect(result.current.data).toBeNull();
    expect(result.current.initialLoading).toBe(true);
    expect(result.current.isRefreshing).toBe(false);

    act(() => {
      resolveSecond(new Response(JSON.stringify({ id: "00000000002" }), { status: 200 }));
    });
    await waitFor(() => expect(result.current.data).toEqual({ id: "00000000002" }));
    expect(result.current.initialLoading).toBe(false);
  });

  it("clears data cleanly on 401 so AuthGate can take over", async () => {
    setToken("tok-1");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ count: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));

    const { result } = renderHook(() => useResource<{ count: number }>("status"));
    await waitFor(() => expect(result.current.data).toEqual({ count: 1 }));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.error?.status).toBe(401));
    expect(result.current.data).toBeNull();
    expect(result.current.isStaleError).toBe(false);
  });

  it("does not fetch when path is null or enabled is false", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { result: nullResult } = renderHook(() => useResource<{ ok: boolean }>(null));
    expect(nullResult.current.initialLoading).toBe(false);
    expect(nullResult.current.data).toBeNull();

    const { result: disabledResult } = renderHook(() =>
      useResource<{ ok: boolean }>("status", { enabled: false })
    );
    expect(disabledResult.current.initialLoading).toBe(false);
    expect(disabledResult.current.data).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("respects global auto-poll toggle for interval polling", async () => {
    vi.useFakeTimers();
    setToken("tok-1");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    );

    const { result: pollCtrl } = renderHook(() => useGlobalAutoPoll());
    expect(pollCtrl.current[0]).toBe(true);

    renderHook(() => useResource<{ ok: boolean }>("status", { pollMs: 1000 }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Pause global auto-poll
    act(() => setGlobalAutoPoll(false));
    expect(pollCtrl.current[0]).toBe(false);

    await act(async () => {
      vi.advanceTimersByTime(3000);
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Resume global auto-poll
    act(() => pollCtrl.current[1](true));
    await act(async () => {
      vi.advanceTimersByTime(1000);
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
