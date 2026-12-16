"use client";

import { useEffect } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { ensureFont, fontCss } from "@/lib/fonts/google";
import { LYRIC_TEMPLATES } from "@/lib/scene/lyric-templates";
import type { LyricStyle } from "@/lib/songs/style";
import { cn } from "@/lib/utils";

/** Fila de plantillas de letras: un toque reemplaza el estilo del nivel por el de la plantilla. */
export function LyricTemplatePicker({ onPick, current }: { onPick: (style: LyricStyle) => void; current?: LyricStyle }) {
  const { t } = useI18n();
  useEffect(() => {
    for (const tpl of LYRIC_TEMPLATES) void ensureFont(tpl.style.font);
  }, []);
  return (
    <div className="space-y-1.5">
      <span className="label-tech">{t("tpl.lyrics")}</span>
      <div className="grid grid-cols-3 gap-1.5" role="list" data-testid="lyric-templates">
        {LYRIC_TEMPLATES.map((tpl) => {
          const s = tpl.style;
          const active = !!current && current.font === s.font && current.position === s.position && current.background === s.background && current.uppercase === s.uppercase;
          return (
            <button
              key={tpl.id}
              type="button"
              role="listitem"
              onClick={() => onPick({ ...s })}
              aria-pressed={active}
              className={cn(
                "press group relative flex aspect-video flex-col overflow-hidden rounded-md bg-[linear-gradient(160deg,#2a1a6b,#0B0A10)] p-1 text-left ring-1 transition",
                active ? "ring-2 ring-accent" : "ring-border hover:ring-muted",
              )}
              data-template={tpl.id}
            >
              <span className={cn("flex flex-1 w-full", s.position === "top" ? "items-start" : s.position === "bottom" ? "items-end" : "items-center", s.align === "left" ? "justify-start" : "justify-center")}>
                <span
                  className="max-w-full truncate rounded-[3px] px-1 leading-tight"
                  style={{
                    fontFamily: s.font ? fontCss(s.font) : undefined,
                    fontWeight: s.bold ? 800 : 400,
                    fontStyle: s.italic ? "italic" : undefined,
                    textTransform: s.uppercase ? "uppercase" : undefined,
                    letterSpacing: s.letterSpacing ? `${s.letterSpacing}em` : undefined,
                    color: s.color ?? "#fff",
                    background: s.background,
                    fontSize: `${Math.max(9, 13 * (s.size ?? 1))}px`,
                    textShadow: s.shadow ? `0 1px ${2 + s.shadow * 2}px rgba(0,0,0,.7)` : undefined,
                    WebkitTextStroke: s.outline ? `0.6px ${s.outlineColor ?? "#000"}` : undefined,
                  }}
                >
                  {t("tpl.sample")}
                </span>
              </span>
              <span className="mt-0.5 truncate text-[10px] text-white/70">{t(`tpl.l.${tpl.id}` as MessageKey)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
