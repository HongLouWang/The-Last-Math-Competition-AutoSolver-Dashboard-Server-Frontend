import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHashUrl, parseHashLocation, useDebouncedValue, useHashRoute } from "./router";

afterEach(() => {
  window.location.hash = "";
  vi.useRealTimers();
});

describe("Hash query router & debounce hook", () => {
  it("parses and builds hash routes with query parameters cleanly", () => {
    const parsed = parseHashLocation("#/problems?local_status=submitted&offset=50");
    expect(parsed.pathname).toBe("/problems");
    expect(parsed.searchParams.get("local_status")).toBe("submitted");
    expect(parsed.searchParams.get("offset")).toBe("50");

    expect(parseHashLocation("").pathname).toBe("/");
    expect(parseHashLocation("#/").pathname).toBe("/");

    expect(buildHashUrl("/problems", { local_status: "merged", q: "", offset: 0, extra: null })).toBe(
      "#/problems?local_status=merged"
    );
    expect(buildHashUrl("tasks", { state: "READY_TO_SUBMIT", offset: 25 })).toBe(
      "#/tasks?state=READY_TO_SUBMIT&offset=25"
    );
    expect(buildHashUrl("/config", {})).toBe("#/config");
  });

  it("synchronizes query param updates and navigation to window.location.hash", () => {
    window.location.hash = "#/prs?state=open";
    const { result } = renderHook(() => useHashRoute());
    expect(result.current.pathname).toBe("/prs");
    expect(result.current.searchParams.get("state")).toBe("open");

    act(() => {
      result.current.setQueryParams({ inspect: 128 });
    });
    expect(window.location.hash).toBe("#/prs?state=open&inspect=128");
    expect(result.current.searchParams.get("inspect")).toBe("128");

    // Removing a query param via null with replace=true
    act(() => {
      result.current.setQueryParams({ inspect: null }, true);
    });
    expect(window.location.hash).toBe("#/prs?state=open");
    expect(result.current.searchParams.get("inspect")).toBeNull();

    // Navigating to a new route and responding to hashchange (e.g., browser Back)
    act(() => {
      result.current.navigate("/problems/00000000042?tab=tasks");
    });
    expect(window.location.hash).toBe("#/problems/00000000042?tab=tasks");
    expect(result.current.pathname).toBe("/problems/00000000042");
    expect(result.current.searchParams.get("tab")).toBe("tasks");

    act(() => {
      window.location.hash = "#/problems?local_status=submitted&offset=50";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(result.current.pathname).toBe("/problems");
    expect(result.current.searchParams.get("local_status")).toBe("submitted");
    expect(result.current.searchParams.get("offset")).toBe("50");
  });

  it("debounces search string updates by delayMs", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ val }) => useDebouncedValue(val, 300), {
      initialProps: { val: "" },
    });
    rerender({ val: "ab" });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(result.current).toBe("");

    rerender({ val: "abelian" });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe("");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("abelian");
  });
});
