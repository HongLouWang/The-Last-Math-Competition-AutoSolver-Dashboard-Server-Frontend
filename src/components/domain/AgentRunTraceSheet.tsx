import { Sheet } from "../ui/Sheet";
import { useI18n } from "../../i18n/I18nContext";
import { AgentTracePane } from "../../features/tasks/AgentTracePane";

export interface AgentRunTraceSheetProps {
  runId: number | null;
  onClose: () => void;
  title?: string;
  highlightStepIdx?: number | null;
}

export function AgentRunTraceSheet({ runId, onClose, title, highlightStepIdx = null }: AgentRunTraceSheetProps) {
  const { t } = useI18n();

  return (
    <Sheet
      open={runId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={title ?? (runId !== null ? t("problemDetail.triageRunTitle", { id: runId }) : "")}
    >
      {runId !== null ? (
        <AgentTracePane initialRunId={runId} highlightStepIdx={highlightStepIdx} singleRunOnly />
      ) : null}
    </Sheet>
  );
}
