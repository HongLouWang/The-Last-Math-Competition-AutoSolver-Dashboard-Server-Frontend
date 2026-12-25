import { afterEach, describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "./clipboard";

describe("copyTextToClipboard", () => {
  const originalClipboard = navigator.clipboard;
  const originalIsSecureContext = window.isSecureContext;
  const originalExecCommand = document.execCommand;

  afterEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: originalClipboard,
    });
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: originalIsSecureContext,
    });
    document.execCommand = originalExecCommand;
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("uses navigator.clipboard.writeText when available in a secure context", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

    const ok = await copyTextToClipboard("hello-secure");

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith("hello-secure");
  });

  it("falls back to execCommand in non-secure (HTTP) contexts", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

    let copiedValue = "";
    document.execCommand = vi.fn().mockImplementation((cmd: string) => {
      if (cmd === "copy") {
        const active = document.activeElement as HTMLTextAreaElement | null;
        copiedValue = active?.value ?? "";
        return true;
      }
      return false;
    });

    const ok = await copyTextToClipboard("http-fallback-value");

    expect(ok).toBe(true);
    expect(writeText).not.toHaveBeenCalled();
    expect(document.execCommand).toHaveBeenCalledWith("copy");
    expect(copiedValue).toBe("http-fallback-value");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("falls back to execCommand when navigator.clipboard is undefined", async () => {
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });

    document.execCommand = vi.fn().mockReturnValue(true);

    const ok = await copyTextToClipboard("no-clipboard-api");

    expect(ok).toBe(true);
    expect(document.execCommand).toHaveBeenCalledWith("copy");
  });

  it("falls back to execCommand when navigator.clipboard.writeText rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    document.execCommand = vi.fn().mockReturnValue(true);

    const ok = await copyTextToClipboard("permission-denied");

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith("permission-denied");
    expect(document.execCommand).toHaveBeenCalledWith("copy");
  });

  it("mounts fallback textarea inside closest dialog to avoid modal focus traps", async () => {
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const button = document.createElement("button");
    dialog.appendChild(button);
    document.body.appendChild(dialog);

    let mountedInsideDialog = false;
    document.execCommand = vi.fn().mockImplementation(() => {
      const textarea = dialog.querySelector("textarea");
      mountedInsideDialog = textarea !== null && textarea.value === "inside-sheet";
      return true;
    });

    const ok = await copyTextToClipboard("inside-sheet", button);

    expect(ok).toBe(true);
    expect(mountedInsideDialog).toBe(true);
    expect(dialog.querySelector("textarea")).toBeNull();
  });

  it("returns false when both Clipboard API and execCommand fail", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Denied"));
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    document.execCommand = vi.fn().mockReturnValue(false);

    const ok = await copyTextToClipboard("cannot-copy");

    expect(ok).toBe(false);
  });
});
