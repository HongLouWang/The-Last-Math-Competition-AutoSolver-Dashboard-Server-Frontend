import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, LOCALE_STORAGE_KEY, useI18n } from "../i18n/I18nContext";
import { enMessages } from "../i18n/messages/en";
import { ENUM_ZH_LABELS, zhMessages } from "../i18n/messages/zh";
import { THEME_STORAGE_KEY, ThemeProvider, useTheme } from "./ThemeContext";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("lang");
  vi.restoreAllMocks();
});

function Probe() {
  const { mode, resolvedTheme, setTheme } = useTheme();
  const { locale, setLocale, t, formatEnum } = useI18n();
  const badge = formatEnum("READY_TO_SUBMIT");
  const unknownBadge = formatEnum("CUSTOM_RAW_STATE");
  return (
    <div>
      <span data-testid="theme">{`${mode}:${resolvedTheme}`}</span>
      <span data-testid="nav-problems">{t("nav.problems")}</span>
      <span data-testid="enum-label">{`${badge.label}|${badge.raw}|${badge.isTranslated}`}</span>
      <span data-testid="enum-unknown">{`${unknownBadge.label}|${unknownBadge.raw}|${unknownBadge.isTranslated}`}</span>
      <span data-testid="interpolated">{t("config.unsavedCount", { count: 3 })}</span>
      <button type="button" onClick={() => setTheme("light")}>
        to-light
      </button>
      <button type="button" onClick={() => setTheme("system")}>
        to-system
      </button>
      <button type="button" onClick={() => setLocale(locale === "en" ? "zh" : "en")}>
        toggle-lang
      </button>
    </div>
  );
}

describe("ThemeProvider and I18nProvider", () => {
  it("defaults to dark theme and English locale, and persists changes to localStorage", () => {
    render(
      <ThemeProvider>
        <I18nProvider>
          <Probe />
        </I18nProvider>
      </ThemeProvider>
    );

    expect(screen.getByTestId("theme")).toHaveTextContent("dark:dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(screen.getByTestId("nav-problems")).toHaveTextContent("Problems");
    expect(screen.getByTestId("enum-label")).toHaveTextContent("READY_TO_SUBMIT|READY_TO_SUBMIT|false");
    expect(screen.getByTestId("enum-unknown")).toHaveTextContent("CUSTOM_RAW_STATE|CUSTOM_RAW_STATE|false");
    expect(screen.getByTestId("interpolated")).toHaveTextContent("3");

    fireEvent.click(screen.getByText("to-light"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(screen.getByTestId("theme")).toHaveTextContent("light:light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    fireEvent.click(screen.getByText("toggle-lang"));
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(screen.getByTestId("nav-problems")).toHaveTextContent("题目与分诊");
    expect(screen.getByTestId("enum-label")).toHaveTextContent("待审批|READY_TO_SUBMIT|true");
    expect(screen.getByTestId("enum-unknown")).toHaveTextContent("CUSTOM_RAW_STATE|CUSTOM_RAW_STATE|false");
  });

  it("tracks prefers-color-scheme changes when theme mode is system", () => {
    let listener: ((e: MediaQueryListEvent) => void) | null = null;
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => {
          listener = cb;
        },
        removeEventListener: () => {
          listener = null;
        },
        dispatchEvent: () => false,
      })),
    });

    try {
      render(
        <ThemeProvider>
          <I18nProvider>
            <Probe />
          </I18nProvider>
        </ThemeProvider>
      );

      fireEvent.click(screen.getByText("to-system"));
      expect(screen.getByTestId("theme")).toHaveTextContent("system:dark");
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

      act(() => {
        listener?.({ matches: true } as MediaQueryListEvent);
      });
      expect(screen.getByTestId("theme")).toHaveTextContent("system:light");
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    } finally {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("respects initialLocale override and handles null/empty enum values safely", () => {
    function NullEnumProbe() {
      const { formatEnum } = useI18n();
      const empty = formatEnum(null);
      return <span data-testid="null-enum">{`${empty.label}|${empty.raw}|${empty.isTranslated}`}</span>;
    }

    render(
      <I18nProvider initialLocale="zh">
        <Probe />
        <NullEnumProbe />
      </I18nProvider>
    );

    expect(screen.getByTestId("nav-problems")).toHaveTextContent("题目与分诊");
    expect(screen.getByTestId("null-enum")).toHaveTextContent("-|-|false");
  });

  it("preserves canonical English labels and complete Chinese translations", () => {
    const enValues = new Set<string>(Object.values(enMessages));
    const requiredCanonicalLabels = [
      "Access key",
      "Unlock",
      "Primary",
      "Overview",
      "Problems",
      "Tasks",
      "Pull Requests",
      "Config",
      "Rework",
      "Log out",
      "Local status",
      "Upstream status",
      "Min triage",
      "Search problems",
      "Task state",
      "PR state",
      "Max Parallel Workers",
      "Save Changes",
      "Rejection detection",
      "Resubmit strategy",
      "Reset Problem",
      "Unlock Rework",
      "Approve Submission",
      "Discard",
    ];
    for (const label of requiredCanonicalLabels) {
      expect(enValues.has(label), `Missing canonical English label: "${label}"`).toBe(true);
    }

    for (const key of Object.keys(enMessages) as Array<keyof typeof enMessages>) {
      expect(typeof zhMessages[key]).toBe("string");
      expect(zhMessages[key].trim().length, `Empty zh message for key: ${key}`).toBeGreaterThan(0);
    }

    expect(Object.keys(enMessages).sort()).toEqual(Object.keys(zhMessages).sort());
    expect(enMessages["nav.routing"]).toBe("AI & Routing");
    expect(zhMessages["nav.routing"]).toBe("模型与路由");
    expect(enMessages["nav.github"]).toBe("GitHub");
    expect(enMessages["routing.priceCacheWrite30m"]).toBe("30m Cache Write");
    expect(enMessages["routing.priceCacheWrite12h"]).toBe("12h Cache Write");

    expect(ENUM_ZH_LABELS.READY_TO_SUBMIT).toBe("待审批");
    expect(ENUM_ZH_LABELS.PROVING).toBe("证明中");
    expect(ENUM_ZH_LABELS.available).toBe("待领取");
    expect(ENUM_ZH_LABELS.resubmit_exhausted).toBe("重做耗尽");
  });
});
