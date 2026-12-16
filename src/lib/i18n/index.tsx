"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en } from "./en";
import { es, type Dictionary } from "./es";
import { pt } from "./pt";

export type Locale = "es" | "en" | "pt";
export type MessageKey = keyof Dictionary;

const DICTS: Record<Locale, Dictionary> = { es, en, pt };
const STORAGE_KEY = "mediahub-locale";

export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  let text = DICTS[locale][key] ?? es[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Primer idioma soportado entre los preferidos del navegador (es por defecto). */
export function detectLocale(langs: readonly string[]): Locale {
  for (const l of langs) {
    const base = l.toLowerCase().slice(0, 2);
    if (base === "es" || base === "en" || base === "pt") return base;
  }
  return "es";
}

export const LOCALES: { id: Locale; label: string; short: string }[] = [
  { id: "es", label: "Español", short: "ES" },
  { id: "en", label: "English", short: "EN" },
  { id: "pt", label: "Português", short: "PT" },
];

interface I18nValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
    if (saved && saved in DICTS) setLocaleState(saved);
    else {
      const detected = detectLocale(navigator.languages ?? [navigator.language]);
      if (detected !== "es") setLocaleState(detected);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLocaleState(l);
  }, []);

  const t = useCallback((key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);
  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n fuera de I18nProvider");
  return ctx;
}
