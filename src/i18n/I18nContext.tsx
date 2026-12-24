import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MessageKey, enMessages } from "./messages/en";
import { ENUM_ZH_LABELS, zhMessages } from "./messages/zh";

export type Locale = "en" | "zh";
export const LOCALE_STORAGE_KEY = "tlmc.locale";

export interface FormattedEnum {
  label: string;
  raw: string;
  isTranslated: boolean;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  formatEnum: (raw: string | null | undefined) => FormattedEnum;
}

function readStoredLocale(fallback?: Locale): Locale {
  if (fallback) return fallback;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === "en" || raw === "zh") return raw;
  } catch {
    // ignore storage errors
  }
  return "en";
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: (key, vars) => interpolate(enMessages[key], vars),
  formatEnum: (raw) => ({ label: raw || "-", raw: raw || "-", isTranslated: false }),
});

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale(initialLocale));

  useEffect(() => {
    try {
      document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    } catch {
      // ignore DOM errors
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      const dict = locale === "zh" ? zhMessages : enMessages;
      return interpolate(dict[key] ?? enMessages[key], vars);
    },
    [locale]
  );

  const formatEnum = useCallback(
    (raw: string | null | undefined): FormattedEnum => {
      const clean = raw || "-";
      if (locale === "zh" && clean in ENUM_ZH_LABELS) {
        return { label: ENUM_ZH_LABELS[clean], raw: clean, isTranslated: true };
      }
      return { label: clean, raw: clean, isTranslated: false };
    },
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t, formatEnum }), [locale, setLocale, t, formatEnum]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export type { MessageKey };
