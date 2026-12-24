import { useCallback, useEffect, useMemo, useState } from "react";

export interface ParsedHashRoute {
  pathname: string;
  searchParams: URLSearchParams;
}

export function parseHashLocation(rawHash: string): ParsedHashRoute {
  const h = rawHash && rawHash.startsWith("#/") ? rawHash.slice(1) : "/";
  const qIdx = h.indexOf("?");
  if (qIdx === -1) {
    return { pathname: h || "/", searchParams: new URLSearchParams() };
  }
  return {
    pathname: h.slice(0, qIdx) || "/",
    searchParams: new URLSearchParams(h.slice(qIdx + 1)),
  };
}

export function buildHashUrl(
  pathname: string,
  params?: Record<string, string | number | null | undefined>
): string {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const sp = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "" || (k === "offset" && Number(v) === 0)) {
        continue;
      }
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `#${cleanPath}?${qs}` : `#${cleanPath}`;
}

export function useHashRoute() {
  const [hash, setHash] = useState<string>(() => window.location.hash || "#/");

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const parsed = useMemo(() => parseHashLocation(hash), [hash]);

  const setQueryParams = useCallback(
    (patch: Record<string, string | number | null | undefined>, replace = false) => {
      const current = parseHashLocation(window.location.hash || "#/");
      const merged: Record<string, string | number | null | undefined> = {};
      current.searchParams.forEach((val, key) => {
        merged[key] = val;
      });
      Object.assign(merged, patch);
      const nextHash = buildHashUrl(current.pathname, merged);
      if (replace) {
        window.history.replaceState(null, "", nextHash);
        setHash(nextHash);
      } else {
        window.location.hash = nextHash;
        setHash(nextHash);
      }
    },
    []
  );

  const navigate = useCallback((hashUrl: string) => {
    const target = hashUrl.startsWith("#") ? hashUrl : `#${hashUrl}`;
    window.location.hash = target;
    setHash(target);
  }, []);

  return {
    hash,
    pathname: parsed.pathname,
    searchParams: parsed.searchParams,
    setQueryParams,
    navigate,
  };
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
