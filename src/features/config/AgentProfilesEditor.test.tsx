import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import type { AgentProfileSpec } from "../../types";
import { AccountOnboardDialog } from "../accounts/AccountOnboardDialog";
import { AgentProfilesEditor } from "./AgentProfilesEditor";

function ProfilesHarness({ initial }: { initial: Record<string, AgentProfileSpec> }) {
  const [profiles, setProfiles] = useState(initial);
  return (
    <I18nProvider>
      <AgentProfilesEditor profiles={profiles} onChange={setProfiles} />
    </I18nProvider>
  );
}

describe("AgentProfilesEditor & subscription-only AccountOnboardDialog", () => {
  it("supports same coding_agent with different models, locks proprietary providers, and enforces disable_thinking_effort & agy suffix lock", () => {
    render(
      <ProfilesHarness
        initial={{
          "zcode-glm": {
            coding_agent: "zcode",
            account_provider: "zai",
            model: "GLM-5.4",
            thinking_effort: "max",
            disable_thinking_effort: false,
            accounts: [],
          },
          "agy-test": {
            coding_agent: "agy",
            account_provider: "agy",
            model: "gemini-pro-orchestrator",
            thinking_effort: "high",
            disable_thinking_effort: false,
            accounts: [],
          },
        }}
      />
    );

    // 1. Add a second zcode profile with a different model & open provider
    const nameInput = screen.getByLabelText("Profile name (e.g. zcode-deepseek)");
    fireEvent.change(nameInput, { target: { value: "zcode-ds" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Profile" }));
    expect(screen.getByTestId("agent-profile-zcode-ds")).toBeInTheDocument();

    // Switch zcode-ds account provider to openai_compat and change model
    fireEvent.change(screen.getByLabelText("zcode-ds Account Provider"), { target: { value: "openai_compat" } });
    fireEvent.change(screen.getByLabelText("zcode-ds Model"), { target: { value: "deepseek-reasoner" } });
    expect((screen.getByLabelText("zcode-ds Model") as HTMLInputElement).value).toBe("deepseek-reasoner");

    // 2. Toggle Disable Thinking Effort switch -> clears & disables effort select
    const effortSel = screen.getByLabelText("zcode-ds Thinking Effort") as HTMLSelectElement;
    expect(effortSel.disabled).toBe(false);
    fireEvent.click(screen.getByLabelText("zcode-ds Disable Thinking Effort"));
    expect(effortSel.disabled).toBe(true);
    expect(effortSel.value).toBe("");

    // 3. Switch zcode-ds to codex -> account_provider locks to codex_sub and disabled
    fireEvent.change(screen.getByLabelText("zcode-ds Coding Agent"), { target: { value: "codex" } });
    const provSel = screen.getByLabelText("zcode-ds Account Provider") as HTMLSelectElement;
    expect(provSel.value).toBe("codex_sub");
    expect(provSel.disabled).toBe(true);

    // 4. Typing an agy tier-suffixed model automatically locks disable_thinking_effort & disables effort dropdown
    const agyEffort = screen.getByLabelText("agy-test Thinking Effort") as HTMLSelectElement;
    expect(agyEffort.value).toBe("high");
    expect(agyEffort.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("agy-test Model"), { target: { value: "gemini-4-carbon-high" } });
    expect(agyEffort.disabled).toBe(true);
    expect(agyEffort.value).toBe("");
    expect(screen.getByText(/embeds a tier suffix/i)).toBeInTheDocument();
  });

  it("enforces subscription-only onboarding for codex_sub/agy/claude_sub and shows base_url+models for openai_compat", () => {
    render(
      <I18nProvider>
        <ToastProvider>
          <AccountOnboardDialog open={true} onOpenChange={vi.fn()} onSaved={vi.fn()} />
        </ToastProvider>
      </I18nProvider>
    );

    const provSelect = screen.getByLabelText("Provider") as HTMLSelectElement;
    // Default is codex_sub -> headless only, no API Key toggle
    expect(provSelect.value).toBe("codex_sub");
    expect(screen.queryByText("API Key")).not.toBeInTheDocument();

    // Switch to agy -> headless only
    fireEvent.change(provSelect, { target: { value: "agy" } });
    expect(screen.queryByText("API Key")).not.toBeInTheDocument();

    // Switch to claude_sub -> headless or Claude Subscription Token (setup-token), no API Key field
    fireEvent.change(provSelect, { target: { value: "claude_sub" } });
    expect(screen.getByText("Claude Subscription Token (setup-token)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Claude Subscription Token (setup-token)"));
    expect(screen.getByLabelText(/Claude Subscription OAuth Token/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("API Key / Token")).not.toBeInTheDocument();

    // Switch to openai_compat -> shows API Key, Base URL, Wire API, Allowed Models
    fireEvent.change(provSelect, { target: { value: "openai_compat" } });
    expect(screen.getByLabelText("API Key / Token")).toBeInTheDocument();
    expect(screen.getByLabelText("Base URL")).toBeInTheDocument();
    expect(screen.getByLabelText("OpenAI Wire API")).toBeInTheDocument();
    expect(screen.getByLabelText(/Allowed Models/i)).toBeInTheDocument();
  });
});
