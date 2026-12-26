import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from "react";
import { ApiError, api, fetchHealthz } from "../api/client";
import { UseResourceResult, useGlobalAutoPoll, useResource } from "../api/useResource";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/ToastProvider";
import { useI18n } from "../i18n/I18nContext";
import type { HealthPayload, StatusPayload } from "../types";

export type PauseLevel = "none" | "drain" | "stop";

export interface TelemetryContextValue {
  status: UseResourceResult<StatusPayload>;
  health: UseResourceResult<HealthPayload>;
  autoPoll: boolean;
  setAutoPoll: (enabled: boolean) => void;
  pauseBusy: boolean;
  requestPauseChange: (level: PauseLevel) => void;
  refreshAll: () => void;
}

const EMPTY_RESOURCE: UseResourceResult<never> = {
  data: null,
  error: null,
  initialLoading: false,
  isRefreshing: false,
  isStaleError: false,
  lastUpdatedAt: null,
  reload: () => {},
};

const TelemetryContext = createContext<TelemetryContextValue>({
  status: EMPTY_RESOURCE,
  health: EMPTY_RESOURCE,
  autoPoll: true,
  setAutoPoll: () => {},
  pauseBusy: false,
  requestPauseChange: () => {},
  refreshAll: () => {},
});

async function loadHealthz(): Promise<HealthPayload> {
  const resp = await fetchHealthz();
  if (!resp.ok) {
    throw new ApiError(resp.status, "healthz_failed", resp.statusText);
  }
  return (await resp.json()) as HealthPayload;
}

export function TelemetryProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const [autoPoll, setAutoPoll] = useGlobalAutoPoll();
  const [pauseBusy, setPauseBusy] = useState(false);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);

  const status = useResource<StatusPayload>("status", { pollMs: 10_000 });
  const health = useResource<HealthPayload>("__healthz__", {
    pollMs: 30_000,
    fetcher: loadHealthz,
  });

  const dispatchPause = useCallback(
    async (level: PauseLevel) => {
      setPauseBusy(true);
      try {
        await api("POST", "pause", { level });
        const toastTitle =
          level === "none"
            ? t("toast.pauseResumed")
            : level === "drain"
              ? t("toast.pauseDraining")
              : t("toast.pauseStopped");
        pushToast({
          title: toastTitle,
          tone: level === "stop" ? "warn" : "ok",
        });
        status.reload();
      } catch (err) {
        const detail = err instanceof ApiError ? err.detail || err.code : String(err);
        pushToast({
          title: t("toast.actionFailed"),
          description: detail,
          tone: "err",
        });
      } finally {
        setPauseBusy(false);
      }
    },
    [pushToast, status, t]
  );

  const requestPauseChange = useCallback(
    (level: PauseLevel) => {
      if (pauseBusy) return;
      if (level === "stop") {
        setStopConfirmOpen(true);
        return;
      }
      void dispatchPause(level);
    },
    [dispatchPause, pauseBusy]
  );

  const handleConfirmStop = useCallback(async () => {
    await dispatchPause("stop");
    setStopConfirmOpen(false);
  }, [dispatchPause]);

  const refreshAll = useCallback(() => {
    status.reload();
    health.reload();
    window.dispatchEvent(new CustomEvent("tlmc:refresh"));
  }, [status, health]);

  const value = useMemo<TelemetryContextValue>(
    () => ({
      status,
      health,
      autoPoll,
      setAutoPoll,
      pauseBusy,
      requestPauseChange,
      refreshAll,
    }),
    [status, health, autoPoll, setAutoPoll, pauseBusy, requestPauseChange, refreshAll]
  );

  return (
    <TelemetryContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={stopConfirmOpen}
        onOpenChange={setStopConfirmOpen}
        title={t("telemetry.stopConfirmTitle")}
        description={t("telemetry.stopConfirmDesc")}
        confirmLabel={t("telemetry.stopConfirmAction")}
        destructive
        busy={pauseBusy}
        onConfirm={handleConfirmStop}
      />
    </TelemetryContext.Provider>
  );
}

export function useTelemetry(): TelemetryContextValue {
  return useContext(TelemetryContext);
}
