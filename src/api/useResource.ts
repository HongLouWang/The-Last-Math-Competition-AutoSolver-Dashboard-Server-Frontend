import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, api } from "./client";

export interface UseResourceOptions {
  pollMs?: number;
  enabled?: boolean;
  fetcher?: () => Promise<unknown>;
}

export interface UseResourceResult<T> {
  data: T | null;
  error: ApiError | null;
  initialLoading: boolean;
  isRefreshing: boolean;
  isStaleError: boolean;
  lastUpdatedAt: number | null;
  reload: () => void;
}

interface ResourceState<T> {
  forPath: string | null;
  data: T | null;
  error: ApiError | null;
  lastUpdatedAt: number | null;
  loading: boolean;
}

const inflight = new Map<string, Promise<unknown>>();
let globalAutoPoll = true;
const autoPollListeners = new Set<() => void>();

export function setGlobalAutoPoll(enabled: boolean): void {
  globalAutoPoll = enabled;
  for (const fn of autoPollListeners) fn();
}

export function useGlobalAutoPoll(): [boolean, (enabled: boolean) => void] {
  const val = useSyncExternalStore(
    (cb) => {
      autoPollListeners.add(cb);
      return () => autoPollListeners.delete(cb);
    },
    () => globalAutoPoll
  );
  return [val, setGlobalAutoPoll];
}

export function resetResourceCacheForTests(): void {
  inflight.clear();
  globalAutoPoll = true;
}

export function useResource<T>(path: string | null, options: UseResourceOptions = {}): UseResourceResult<T> {
  const { pollMs, enabled = true, fetcher } = options;
  const [autoPoll] = useGlobalAutoPoll();
  const [nonce, setNonce] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [state, setState] = useState<ResourceState<T>>(() => ({
    forPath: path,
    data: null,
    error: null,
    lastUpdatedAt: null,
    loading: Boolean(path && enabled),
  }));

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!path || !enabled) {
      setState((prev) =>
        prev.forPath === path
          ? { ...prev, loading: false }
          : { forPath: path, data: null, error: null, lastUpdatedAt: null, loading: false }
      );
      return;
    }

    let active = true;
    setState((prev) =>
      prev.forPath === path
        ? { ...prev, loading: true }
        : { forPath: path, data: null, error: null, lastUpdatedAt: null, loading: true }
    );

    const key = `${path}::${nonce}`;
    let req = inflight.get(key) as Promise<T> | undefined;
    if (!req) {
      const customFetcher = fetcherRef.current;
      req = (customFetcher ? (customFetcher() as Promise<T>) : api<T>("GET", path)).finally(() => {
        inflight.delete(key);
      });
      inflight.set(key, req);
    }

    req
      .then((res) => {
        if (!active) return;
        setState({
          forPath: path,
          data: res,
          error: null,
          lastUpdatedAt: Date.now(),
          loading: false,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err instanceof ApiError ? err : new ApiError(0, "network_error", String(err));
        setState((prev) => {
          const keepSnapshot = apiErr.status !== 401 && prev.forPath === path;
          return {
            forPath: path,
            data: keepSnapshot ? prev.data : null,
            error: apiErr,
            lastUpdatedAt: keepSnapshot ? prev.lastUpdatedAt : null,
            loading: false,
          };
        });
      });

    return () => {
      active = false;
    };
  }, [path, enabled, nonce]);

  useEffect(() => {
    if (!pollMs || pollMs <= 0 || !enabled || !path || !autoPoll) return;
    const id = window.setInterval(() => {
      if (!document.hidden) reload();
    }, pollMs);
    return () => window.clearInterval(id);
  }, [pollMs, enabled, path, autoPoll, reload]);

  const isSamePath = state.forPath === path;
  const data = isSamePath ? state.data : null;
  const error = isSamePath ? state.error : null;
  const lastUpdatedAt = isSamePath ? state.lastUpdatedAt : null;
  const loading = path && enabled ? (isSamePath ? state.loading : true) : false;

  return {
    data,
    error,
    initialLoading: loading && data === null,
    isRefreshing: loading && data !== null,
    isStaleError: data !== null && error !== null && error.status !== 401,
    lastUpdatedAt,
    reload,
  };
}
