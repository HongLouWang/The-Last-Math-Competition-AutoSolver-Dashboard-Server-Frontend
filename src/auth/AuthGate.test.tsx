import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthGate } from "./AuthGate";
import { TOKEN_KEY, getToken, setToken } from "./token";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("AuthGate", () => {
  it("prompts for key when no token, saves token on success, and reveals children", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ token: "tok-123", expires_at: "2027-01-01T00:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <AuthGate>
        <div>Secret Dashboard</div>
      </AuthGate>
    );

    expect(screen.queryByText("Secret Dashboard")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Access key"), { target: { value: "my-key" } });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));

    await waitFor(() => expect(screen.getByText("Secret Dashboard")).toBeInTheDocument());
    expect(getToken()).toBe("tok-123");
  });

  it("shows error on invalid key and rate limit without saving token", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "invalid_key" }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "rate_limited" }), { status: 429 }));

    render(
      <AuthGate>
        <div>Secret Dashboard</div>
      </AuthGate>
    );

    fireEvent.change(screen.getByLabelText("Access key"), { target: { value: "bad" } });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Invalid key"));
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Too many attempts, retry later"));
  });

  it("verifies stored token via /api/auth/me and clears on 401", async () => {
    setToken("stale-tok");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));

    render(
      <AuthGate>
        <div>Secret Dashboard</div>
      </AuthGate>
    );

    await waitFor(() => expect(screen.getByLabelText("Access key")).toBeInTheDocument());
    expect(getToken()).toBeNull();
  });

  it("toggles access key visibility between password and text", () => {
    render(
      <AuthGate>
        <div>Secret Dashboard</div>
      </AuthGate>
    );

    const input = screen.getByLabelText("Access key") as HTMLInputElement;
    expect(input.type).toBe("password");

    const toggleBtn = screen.getByRole("button", { name: "Show" });
    fireEvent.click(toggleBtn);
    expect(input.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(input.type).toBe("password");
  });
});
