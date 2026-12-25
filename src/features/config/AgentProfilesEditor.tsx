import { Lock, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Switch } from "../../components/ui/Switch";
import { useI18n } from "../../i18n/I18nContext";
import {
  AGENT_CLI_IDS,
  NATIVE_THINKING_EFFORTS,
  OPEN_ACCOUNT_PROVIDERS,
  PROPRIETARY_AGENT_PROVIDERS,
  agyModelHasTierSuffix,
  type AgentAccountProviderId,
  type AgentProfileSpec,
  type CodingAgentId,
} from "../../types";

export interface AgentProfilesEditorProps {
  profiles: Record<string, AgentProfileSpec>;
  disabled?: boolean;
  onChange: (next: Record<string, AgentProfileSpec>) => void;
}

function defaultProviderForAgent(agent: CodingAgentId): AgentAccountProviderId {
  const locked = PROPRIETARY_AGENT_PROVIDERS[agent];
  if (locked) return locked;
  if (agent === "zcode") return "zai";
  if (agent === "mcode") return "minimax";
  return "openai_compat";
}

function defaultModelForAgent(agent: CodingAgentId): string {
  switch (agent) {
    case "zcode":
      return "GLM-5.4";
    case "agy":
      return "gemini-4-carbon-high";
    case "codex":
      return "gpt-5.4";
    case "claudecode":
      return "claude-opus-4-6";
    case "mcode":
      return "MiniMax-M2";
    case "opencode":
      return "deepseek-reasoner";
  }
}

export function AgentProfilesEditor({ profiles, disabled = false, onChange }: AgentProfilesEditorProps) {
  const { t } = useI18n();
  const [newName, setNewName] = useState("");

  const entries = Object.entries(profiles);

  function updateProfile(name: string, patch: Partial<AgentProfileSpec>) {
    const cur = profiles[name];
    if (!cur) return;
    const merged: AgentProfileSpec = { ...cur, ...patch };

    // Lock proprietary account_provider when coding_agent changes
    const locked = PROPRIETARY_AGENT_PROVIDERS[merged.coding_agent];
    if (locked) {
      merged.account_provider = locked;
    } else if (!OPEN_ACCOUNT_PROVIDERS.includes(merged.account_provider as (typeof OPEN_ACCOUNT_PROVIDERS)[number])) {
      merged.account_provider = defaultProviderForAgent(merged.coding_agent);
    }

    // Enforce native thinking_effort validity & agy tier-suffix auto-lock
    const agySuffixLocked = merged.coding_agent === "agy" && agyModelHasTierSuffix(merged.model);
    if (agySuffixLocked) {
      merged.disable_thinking_effort = true;
      merged.thinking_effort = null;
    } else if (merged.disable_thinking_effort) {
      merged.thinking_effort = null;
    } else if (
      merged.thinking_effort !== null &&
      !NATIVE_THINKING_EFFORTS[merged.coding_agent].includes(merged.thinking_effort)
    ) {
      merged.thinking_effort = null;
    }

    onChange({ ...profiles, [name]: merged });
  }

  function addProfile() {
    const slug = newName.trim();
    if (!slug || profiles[slug]) return;
    const agent: CodingAgentId = "zcode";
    onChange({
      ...profiles,
      [slug]: {
        coding_agent: agent,
        account_provider: defaultProviderForAgent(agent),
        model: defaultModelForAgent(agent),
        thinking_effort: "max",
        disable_thinking_effort: false,
        accounts: [],
      },
    });
    setNewName("");
  }

  function removeProfile(name: string) {
    const next = { ...profiles };
    delete next[name];
    onChange(next);
  }

  const inputClass =
    "h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]";

  return (
    <div className="flex flex-col gap-3">
      {entries.length === 0 ? (
        <div className="rounded-md border border-dashed border-[var(--border-subtle)] px-3 py-3 text-[12px] text-[var(--fg-muted)]">
          {t("config.noProfilesDefined")}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map(([name, spec]) => {
            const lockedProvider = PROPRIETARY_AGENT_PROVIDERS[spec.coding_agent];
            const agySuffixLocked = spec.coding_agent === "agy" && agyModelHasTierSuffix(spec.model);
            const effortDisabled = disabled || spec.disable_thinking_effort || agySuffixLocked;
            const nativeEfforts = NATIVE_THINKING_EFFORTS[spec.coding_agent];

            return (
              <div
                key={name}
                data-testid={`agent-profile-${name}`}
                className="flex flex-col gap-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="text-[13px] font-semibold font-mono-tabular text-[var(--fg-primary)]">{name}</code>
                    {lockedProvider ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-mono-tabular text-[var(--fg-secondary)]">
                        <Lock className="h-2.5 w-2.5" />
                        {t("config.profileLockedSub")}
                      </span>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    aria-label={`${t("config.removeItem")} ${name}`}
                    onClick={() => removeProfile(name)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--status-err-fg)]" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("config.profileCodingAgent")}</span>
                    <select
                      aria-label={`${name} ${t("config.profileCodingAgent")}`}
                      value={spec.coding_agent}
                      disabled={disabled}
                      onChange={(e) => {
                        const nextAgent = e.target.value as CodingAgentId;
                        updateProfile(name, {
                          coding_agent: nextAgent,
                          account_provider: defaultProviderForAgent(nextAgent),
                        });
                      }}
                      className={inputClass}
                    >
                      {AGENT_CLI_IDS.map((cli) => (
                        <option key={cli} value={cli}>
                          {cli}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("config.profileAccountProvider")}</span>
                    <select
                      aria-label={`${name} ${t("config.profileAccountProvider")}`}
                      value={lockedProvider ?? spec.account_provider}
                      disabled={disabled || Boolean(lockedProvider)}
                      onChange={(e) =>
                        updateProfile(name, { account_provider: e.target.value as AgentAccountProviderId })
                      }
                      className={inputClass}
                    >
                      {lockedProvider ? (
                        <option value={lockedProvider}>{lockedProvider}</option>
                      ) : (
                        OPEN_ACCOUNT_PROVIDERS.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("config.profileModel")}</span>
                    <input
                      type="text"
                      aria-label={`${name} ${t("config.profileModel")}`}
                      value={spec.model}
                      disabled={disabled}
                      onChange={(e) => updateProfile(name, { model: e.target.value })}
                      className={inputClass}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-[var(--fg-secondary)]">
                    <span>{t("config.profileThinkingEffort")}</span>
                    <select
                      aria-label={`${name} ${t("config.profileThinkingEffort")}`}
                      value={effortDisabled || spec.thinking_effort == null ? "" : spec.thinking_effort}
                      disabled={effortDisabled}
                      onChange={(e) =>
                        updateProfile(name, { thinking_effort: e.target.value === "" ? null : e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">{t("common.default")}</option>
                      {nativeEfforts.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Switch
                      aria-label={`${name} ${t("config.profileDisableThinkingEffort")}`}
                      checked={Boolean(spec.disable_thinking_effort || agySuffixLocked)}
                      disabled={disabled || agySuffixLocked}
                      onCheckedChange={(checked) =>
                        updateProfile(name, {
                          disable_thinking_effort: checked,
                          thinking_effort: checked ? null : spec.thinking_effort,
                        })
                      }
                    />
                    <span className="text-[12px] text-[var(--fg-secondary)]">
                      {t("config.profileDisableThinkingEffort")}
                    </span>
                    {agySuffixLocked ? (
                      <span className="text-[11px] text-[var(--status-warn-fg)]">
                        {t("config.profileAgySuffixLocked")}
                      </span>
                    ) : null}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-[var(--fg-secondary)] min-w-[220px] flex-1 max-w-sm">
                    <span className="shrink-0">{t("config.profileAccounts")}</span>
                    <input
                      type="text"
                      aria-label={`${name} ${t("config.profileAccounts")}`}
                      value={(spec.accounts ?? []).join(", ")}
                      disabled={disabled}
                      placeholder="acct-1, acct-2"
                      onChange={(e) =>
                        updateProfile(name, {
                          accounts: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className={inputClass}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          aria-label={t("config.profileNamePlaceholder")}
          placeholder={t("config.profileNamePlaceholder")}
          value={newName}
          disabled={disabled}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addProfile();
            }
          }}
          className="h-8 w-64 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-mono-tabular text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-info)]"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || !newName.trim() || Boolean(profiles[newName.trim()])}
          onClick={addProfile}
        >
          <Plus className="h-3.5 w-3.5" />
          {t("config.addProfile")}
        </Button>
      </div>
    </div>
  );
}
