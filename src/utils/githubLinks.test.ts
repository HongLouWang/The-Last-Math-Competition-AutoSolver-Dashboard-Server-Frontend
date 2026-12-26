import { describe, expect, it } from "vitest";
import type { EventItem, EventsListPayload, ProfileItem } from "../types";
import { buildGithubProofLinks } from "./githubLinks";

describe("buildGithubProofLinks & Stage 1 types", () => {
  it("derives Lean, LaTeX, PDF, and commit links from fork_repo and submission metadata", () => {
    const links = buildGithubProofLinks({
      forkRepo: "Alice/The-Last-Math-Competition",
      upstreamRepo: "RSI-Labs/The-Last-Math-Competition",
      prUrl: "https://github.com/RSI-Labs/The-Last-Math-Competition/pull/42",
      branch: "submission-00000000001",
      commitSha: "deadbeef1234",
      submissionDir: "submissions/00000000001",
      problemId: "00000000001",
    });

    expect(links).not.toBeNull();
    expect(links?.repoSlug).toBe("Alice/The-Last-Math-Competition");
    expect(links?.ref).toBe("deadbeef1234");
    expect(links?.mainLeanUrl).toBe(
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000001/lean/Main.lean"
    );
    expect(links?.reportTexUrl).toBe(
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000001/report.tex"
    );
    expect(links?.reportPdfUrl).toBe(
      "https://github.com/Alice/The-Last-Math-Competition/blob/deadbeef1234/submissions/00000000001/report.pdf"
    );
    expect(links?.commitUrl).toBe(
      "https://github.com/Alice/The-Last-Math-Competition/commit/deadbeef1234"
    );
  });

  it("falls back to branch and problemId when commitSha or submissionDir is absent, and returns null without repo or ref", () => {
    const branchOnly = buildGithubProofLinks({
      forkRepo: "https://github.com/Alice/TLMC-Fork.git",
      branch: "submission-00000000009",
      problemId: "00000000009",
    });
    expect(branchOnly?.mainLeanUrl).toBe(
      "https://github.com/Alice/TLMC-Fork/blob/submission-00000000009/submissions/00000000009/lean/Main.lean"
    );
    expect(branchOnly?.commitUrl).toBeNull();

    expect(buildGithubProofLinks({ branch: "main" })).toBeNull();

    const fromUpstreamAndSolutions = buildGithubProofLinks({
      forkRepo: "your-github-id/The-Last-Math-Competition",
      upstreamRepo: "RSI-Labs/The-Last-Math-Competition",
      prUrl: "https://github.com/RSI-Labs/The-Last-Math-Competition/pull/88",
      branch: "submission-00000000012",
      submissionDir: "var/mirror/solutions/00000000012/alice_submission_20261227000000",
      problemId: "00000000012",
    });
    expect(fromUpstreamAndSolutions?.repoSlug).toBe("RSI-Labs/The-Last-Math-Competition");
    expect(fromUpstreamAndSolutions?.mainLeanUrl).toBe(
      "https://github.com/RSI-Labs/The-Last-Math-Competition/blob/submission-00000000012/solutions/00000000012/alice_submission_20261227000000/lean/Main.lean"
    );
    expect(
      buildGithubProofLinks({
        forkRepo: "your-github-id/The-Last-Math-Competition",
        prUrl: "https://github.com/RSI-Labs/The-Last-Math-Competition/pull/88",
        branch: "submission-00000000012",
        problemId: "00000000012",
      })
    ).toBeNull();

    const varFallback = buildGithubProofLinks({
      forkRepo: "Alice/TLMC-Fork",
      branch: "submission-00000000015",
      submissionDir: "var/runs/00000000015/task-1",
      problemId: "00000000015",
    });
    expect(varFallback?.mainLeanUrl).toBe(
      "https://github.com/Alice/TLMC-Fork/blob/submission-00000000015/submissions/00000000015/lean/Main.lean"
    );

    const ev: EventItem = {
      id: 10,
      task_id: null,
      problem_id: "00000000001",
      type: "ctl_pause_set",
      payload: { level: "drain" },
      ts: "2026-12-25T00:00:00Z",
    };
    const list: EventsListPayload = { items: [ev], next_after_id: 10 };
    const spec: ProfileItem = {
      name: "codex-main",
      coding_agent: "codex",
      provider_id: "codex_sub",
      provider_kind: "subscription",
      model_id: "gpt-5.4",
      thinking_effort: "high",
      description: null,
      allowed_accounts: [],
      referenced_by_roles: ["prover"],
    };
    expect(list.next_after_id).toBe(10);
    expect(spec.coding_agent).toBe("codex");
  });
});
