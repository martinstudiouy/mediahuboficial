"use client";

import { LOCALES, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Selector compacto ES · EN · PT. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t("lang.label")} className={cn("flex items-center gap-1 rounded-full border border-border p-0.5", className)}>
      {LOCALES.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={locale === l.id}
          title={l.label}
          onClick={() => setLocale(l.id)}
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
            locale === l.id ? "bg-accent text-white" : "text-muted hover:text-fg",
          )}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
