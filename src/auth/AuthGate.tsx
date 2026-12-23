import { FormEvent, ReactNode, useEffect, useState } from "react";
import { ApiError, checkSession, login } from "../api/client";
import { getToken } from "./token";

interface AuthGateProps {
  children: ReactNode;
}

type GateState = "checking" | "locked" | "unlocked";

export function AuthGate({ children }: AuthGateProps) {
  const [state, setState] = useState<GateState>(() => (getToken() ? "checking" : "locked"));
  const [keyInput, setKeyInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (getToken()) {
      checkSession()
        .then((ok) => {
          if (active) setState(ok ? "unlocked" : "locked");
        })
        .catch(() => {
          if (active) setState("locked");
        });
    } else {
      setState("locked");
    }

    const onUnauthorized = () => {
      setState("locked");
      setError("Session expired. Please enter the access key again.");
    };
    window.addEventListener("tlmc:unauthorized", onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("tlmc:unauthorized", onUnauthorized);
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!keyInput.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await login(keyInput);
      setKeyInput("");
      setState("unlocked");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) setError("Invalid key");
        else if (err.status === 429) setError("Too many attempts, retry later");
        else if (err.status === 503) setError("Server not configured");
        else setError(err.detail || err.code);
      } else {
        setError("Could not reach dashboard server");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "checking") {
    return (
      <main className="gate-shell">
        <div className="gate-card">
          <h1>TLMC AutoResolver Dashboard</h1>
          <p className="muted">Verifying session…</p>
        </div>
      </main>
    );
  }

  if (state === "locked") {
    return (
      <main className="gate-shell">
        <div className="gate-card">
          <p className="eyebrow">ACCESS REQUIRED</p>
          <h1>TLMC AutoResolver Dashboard</h1>
          <p className="muted">Enter the dashboard access key to unlock monitoring and controls.</p>
          <form onSubmit={onSubmit} className="gate-form">
            <label htmlFor="access-key-input">Access key</label>
            <input
              id="access-key-input"
              type="password"
              aria-label="Access key"
              autoComplete="current-password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Enter access key"
              disabled={submitting}
            />
            {error && (
              <p className="error-banner" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary" disabled={submitting || !keyInput.trim()}>
              {submitting ? "Unlocking…" : "Unlock"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
