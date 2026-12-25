function findFallbackContainer(anchor?: HTMLElement | null): HTMLElement {
  if (anchor && typeof anchor.closest === "function") {
    const dialogContainer = anchor.closest<HTMLElement>(
      '[role="dialog"], [role="alertdialog"], [data-radix-dialog-content]'
    );
    if (dialogContainer) {
      return dialogContainer;
    }
  }
  return document.body;
}

function fallbackCopyText(text: string, anchor?: HTMLElement | null): boolean {
  if (typeof document === "undefined" || !document.body) {
    return false;
  }

  const container = findFallbackContainer(anchor);
  const activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const selection = typeof window !== "undefined" ? window.getSelection() : null;
  const savedRanges: Range[] = [];
  if (selection) {
    for (let i = 0; i < selection.rangeCount; i += 1) {
      savedRanges.push(selection.getRangeAt(i).cloneRange());
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.setAttribute("aria-hidden", "true");
  textarea.tabIndex = -1;
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "0";
  textarea.style.width = "2em";
  textarea.style.height = "2em";
  textarea.style.padding = "0";
  textarea.style.border = "0";
  textarea.style.outline = "none";
  textarea.style.boxShadow = "none";
  textarea.style.background = "transparent";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  textarea.style.fontSize = "16px";

  container.appendChild(textarea);

  let copied = false;
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    copied = typeof document.execCommand === "function" && document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    if (textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
    if (selection) {
      selection.removeAllRanges();
      for (const range of savedRanges) {
        try {
          selection.addRange(range);
        } catch {
          // ignore invalid ranges if DOM changed
        }
      }
    }
    if (activeElement && activeElement.isConnected) {
      try {
        activeElement.focus({ preventScroll: true });
      } catch {
        // ignore focus restoration errors
      }
    }
  }

  return copied;
}

/**
 * Copy text to the system clipboard with automatic fallback for non-secure (HTTP)
 * contexts, denied Clipboard API permissions, and modal/drawer focus traps.
 */
export async function copyTextToClipboard(text: string, anchor?: HTMLElement | null): Promise<boolean> {
  const content = typeof text === "string" ? text : String(text ?? "");

  const isSecure = typeof window === "undefined" || window.isSecureContext !== false;
  const hasAsyncClipboard =
    typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function";

  if (isSecure && hasAsyncClipboard) {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      // Fall through to execCommand fallback when Clipboard API is blocked or fails.
    }
  }

  return fallbackCopyText(content, anchor);
}
