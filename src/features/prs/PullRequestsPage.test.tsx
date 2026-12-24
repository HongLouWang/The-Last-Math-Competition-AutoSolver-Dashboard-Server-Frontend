import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResourceCacheForTests } from "../../api/useResource";
import { setToken } from "../../auth/token";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { I18nProvider } from "../../i18n/I18nContext";
import { PullRequestsPage } from "./PullRequestsPage";

afterEach(() => {
  cleanup();
  resetResourceCacheForTests();
  window.localStorage.clear();
  window.location.hash = "";
  vi.restoreAllMocks();
});

describe("PullRequestsPage & PrDetailSheet", () => {
  it("syncs PR state filter to hash URL, opens slide-over drawer with attempt history & comments, and unlocks exhausted rework", async () => {
    setToken("t1");
    window.location.hash = "#/prs";
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/problems/00000000019/rework/unlock") && init?.method === "POST") {
        return new Response(JSON.stringify({ problem_id: "00000000019", limit: 11 }), { status: 200 });
      }
      if (url.endsWith("/api/v1/prs/128")) {
        return new Response(
          JSON.stringify({
            id: 128,
            task_id: "4e21b809-0000-0000-0000-000000000001",
            problem_id: "00000000019",
            branch: "tlmc/00000000019-att10",
            submission_dir: "submissions/00000000019",
            commit_sha: "9f3c1d8a",
            pr_number: 128,
            pr_url: "https://github.com/example/repo/pull/128",
            pr_state: "closed",
            attempt_no: 10,
            rework_of_submission_id: 119,
            created_at: "2026-12-25T01:00:00Z",
            rejection: {
              id: 7,
              kind: "closed",
              category: "lean_error",
              summary: "Toolchain mismatch",
              action_items: ["Update Finset lemma"],
              status: "exhausted",
              detected_at: "2026-12-25T02:00:00Z",
            },
            history: [
              { id: 41, task_id: "t-1", pr_number: 41, pr_url: null, pr_state: "closed", attempt_no: 1, created_at: null },
              { id: 128, task_id: "t-10", pr_number: 128, pr_url: null, pr_state: "closed", attempt_no: 10, created_at: null },
            ],
            pr_comments: [{ author: "maintainer", state: "CHANGES_REQUESTED", body: "Please update Main.lean" }],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/v1/prs/41")) {
        return new Response(
          JSON.stringify({
            id: 41,
            task_id: "t-1",
            problem_id: "00000000019",
            branch: "tlmc/00000000019-att1",
            submission_dir: "submissions/00000000019",
            commit_sha: "1a2b3c4d",
            pr_number: 41,
            pr_url: "https://github.com/example/repo/pull/41",
            pr_state: "closed",
            attempt_no: 1,
            rework_of_submission_id: null,
            created_at: "2026-12-24T01:00:00Z",
            rejection: null,
            history: [
              { id: 41, task_id: "t-1", pr_number: 41, pr_url: null, pr_state: "closed", attempt_no: 1, created_at: null },
              { id: 128, task_id: "t-10", pr_number: 128, pr_url: null, pr_state: "closed", attempt_no: 10, created_at: null },
            ],
            pr_comments: [],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 128,
              task_id: "4e21b809-0000-0000-0000-000000000001",
              problem_id: "00000000019",
              branch: "tlmc/00000000019-att10",
              pr_number: 128,
              pr_url: "https://github.com/example/repo/pull/128",
              pr_state: "closed",
              attempt_no: 10,
              rework_of_submission_id: 119,
              comments_count: 1,
              created_at: "2026-12-25T01:00:00Z",
              rejection: {
                id: 7,
                kind: "closed",
                category: "lean_error",
                summary: "Toolchain mismatch",
                action_items: ["Update Finset lemma"],
                status: "exhausted",
                detected_at: null,
              },
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        }),
        { status: 200 }
      );
    });

    render(
      <I18nProvider>
        <ToastProvider>
          <PullRequestsPage />
        </ToastProvider>
      </I18nProvider>
    );

    await waitFor(() => expect(screen.getAllByText("#128").length).toBeGreaterThan(0));

    fireEvent.change(screen.getByLabelText("PR state"), { target: { value: "closed" } });
    expect(window.location.hash).toBe("#/prs?state=closed");

    fireEvent.click(screen.getAllByRole("button", { name: "Details" })[0]);
    expect(window.location.hash).toBe("#/prs?state=closed&inspect=128");

    await waitFor(() => expect(screen.getByText("Update Finset lemma")).toBeInTheDocument());
    expect(screen.getByText("9f3c1d8a")).toBeInTheDocument();
    expect(screen.getByText(/Please update Main\.lean/)).toBeInTheDocument();
    expect(screen.getByText(/#1 · PR #41/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Unlock Rework/i }));
    await waitFor(() =>
      expect(spy.mock.calls.some(([u]) => String(u).endsWith("/api/v1/problems/00000000019/rework/unlock"))).toBe(true)
    );

    // Switching to sibling attempt #1 inside the drawer updates inspect param and loads prs/41
    fireEvent.click(screen.getByRole("button", { name: /#1 · PR #41/i }));
    expect(window.location.hash).toBe("#/prs?state=closed&inspect=41");
    await waitFor(() => expect(screen.getByText("1a2b3c4d")).toBeInTheDocument());
  });
});
