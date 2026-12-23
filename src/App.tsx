import { useCallback, useEffect, useMemo, useState } from "react";

export interface ProbeStatus {
  configured: boolean;
  ok: boolean;
  schema_present?: boolean;
  error_type?: string | null;
}

export interface HealthPayload {
  status: string;
  service: string;
  timestamp_utc: string;
  postgres?: ProbeStatus;
  redis?: ProbeStatus;
}

type BackendConnectionState =
  | { kind: "checking" }
  | { kind: "connected"; payload: HealthPayload }
  | { kind: "standalone"; reason: string };

const OVERVIEW_CARDS = [
  {
    title: "Formal Proving & Reports",
    description:
      "Autonomous conjecture solving combining Lean 4 formal proofs with structured LaTeX technical reports.",
  },
  {
    title: "Layered Verification",
    description:
      "Deterministic compiler and sanity gates paired with isolated, fresh-session AI review sandboxes.",
  },
  {
    title: "Independent Container Topology",
    description:
      "Decoupled React frontend and Django ASGI backend services built for standalone or unified Docker deployment.",
  },
] as const;

export function resolveApiBaseUrl(): string {
  const runtimeUrl =
    typeof window !== "undefined" ? window.__TLMC_CONFIG__?.apiBaseUrl : undefined;
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  const raw = (runtimeUrl ?? envUrl ?? "").trim();
  return raw.replace(/\/+$/, "");
}

function formatBackendProbe(label: string, probe?: ProbeStatus): string {
  if (!probe) {
    return `${label}: unavailable`;
  }
  if (!probe.configured) {
    return `${label}: not configured`;
  }
  if (probe.ok) {
    return probe.schema_present === false
      ? `${label}: connected (schema missing)`
      : `${label}: connected`;
  }
  return probe.error_type ? `${label}: unreachable (${probe.error_type})` : `${label}: unreachable`;
}

export default function App() {
  const apiBaseUrl = useMemo(() => resolveApiBaseUrl(), []);
  const healthUrl = `${apiBaseUrl}/healthz`;
  const adminUrl = `${apiBaseUrl}/admin/`;

  const [backendState, setBackendState] = useState<BackendConnectionState>({ kind: "checking" });
  const [refreshTick, setRefreshTick] = useState(0);

  const triggerRefresh = useCallback(() => {
    setBackendState({ kind: "checking" });
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function probeBackend() {
      try {
        const response = await fetch(healthUrl, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) {
          setBackendState({
            kind: "standalone",
            reason: `Backend returned HTTP ${response.status}; running as independent frontend.`,
          });
          return;
        }
        const data = (await response.json()) as HealthPayload;
        if (!data || typeof data.status !== "string" || typeof data.service !== "string") {
          setBackendState({
            kind: "standalone",
            reason: "Backend API not connected; running as independent frontend.",
          });
          return;
        }
        setBackendState({ kind: "connected", payload: data });
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? `Backend API not connected (${err.message}); running as independent frontend.`
            : "Backend API not connected; running as independent frontend.";
        setBackendState({ kind: "standalone", reason: message });
      }
    }

    void probeBackend();

    return () => {
      controller.abort();
    };
  }, [healthUrl, refreshTick]);

  return (
    <main className="page">
      <section className="hero">
        <div className="pill">TLMC AutoResolver &bull; Web Console</div>
        <h1>Welcome to TLMC AutoResolver Dashboard</h1>
        <p>
          Control surface and observability portal for The Last Math Competition AutoResolver.
          Monitor Lean 4 proof synthesis, deterministic verification gates, independent AI review
          rounds, and upstream submission readiness from a clean, decoupled React web client.
        </p>
        <div className="hero-actions">
          <button type="button" className="btn btn-primary" onClick={triggerRefresh}>
            Refresh Backend Status
          </button>
          <a className="btn" href={healthUrl}>
            Backend Health ({healthUrl})
          </a>
          <a className="btn" href="/frontend-healthz">
            Frontend Health
          </a>
          <a className="btn" href={adminUrl}>
            Django Admin
          </a>
        </div>
      </section>

      <section className="grid" aria-label="Architecture Highlights">
        {OVERVIEW_CARDS.map((card) => (
          <article className="card" key={card.title}>
            <h2>{card.title}</h2>
            <p>{card.description}</p>
          </article>
        ))}
      </section>

      <section className="status-panel" aria-label="Runtime Status">
        <div className="status-header">
          <h2>Service Connectivity</h2>
          <span className="meta">
            API Target: {apiBaseUrl ? apiBaseUrl : "same-origin (/healthz)"}
          </span>
        </div>

        <div className="status-grid">
          <div className="status-item">
            <div className="status-label">React Frontend</div>
            <span className="badge badge-ok">READY</span>
            <div className="meta">Service: tlmc-autoresolver-dashboard-frontend</div>
          </div>

          <div className="status-item">
            <div className="status-label">Django Backend</div>
            {backendState.kind === "checking" && (
              <>
                <span className="badge badge-warn">CHECKING...</span>
                <div className="meta">Probing {healthUrl}</div>
              </>
            )}
            {backendState.kind === "connected" && (
              <>
                <span className="badge badge-ok">CONNECTED</span>
                <div className="meta">
                  Service: {backendState.payload.service} ({backendState.payload.status.toUpperCase()})
                </div>
                <div className="meta">Checked (UTC): {backendState.payload.timestamp_utc}</div>
              </>
            )}
            {backendState.kind === "standalone" && (
              <>
                <span className="badge badge-warn">STANDALONE MODE</span>
                <div className="meta">{backendState.reason}</div>
              </>
            )}
          </div>

          <div className="status-item">
            <div className="status-label">Data Backends</div>
            {backendState.kind === "connected" ? (
              <>
                <span className="badge badge-ok">PROBED</span>
                <div className="meta">
                  {formatBackendProbe("PostgreSQL", backendState.payload.postgres)}
                </div>
                <div className="meta">
                  {formatBackendProbe("Redis", backendState.payload.redis)}
                </div>
              </>
            ) : (
              <>
                <span className="badge badge-warn">DEFERRED</span>
                <div className="meta">
                  Available once the Django Dashboard Server container is reachable.
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
