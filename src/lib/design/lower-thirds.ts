/** Estilos de tercio inferior (props de la salida): orador, mensaje o redes. */
import type { LowerThirdContent, LowerThirdTemplate } from "@/lib/live/types";

export const LOWER_THIRD_TEMPLATES: LowerThirdTemplate[] = ["classic", "pill", "bold", "minimal", "news", "split", "card", "neon"];

/** Plantillas que ocupan todo el ancho (no usan el lado). */
export const FULL_WIDTH: ReadonlySet<LowerThirdTemplate> = new Set(["news"]);

export function emptyLowerThird(): LowerThirdContent {
  return { template: "classic", title: "", subtitle: "", side: "left" };
}

/** Normaliza lo que llega de la nube o de una versión vieja. */
export function normalizeLowerThird(v: Partial<LowerThirdContent> | undefined): LowerThirdContent {
  const t = v?.template && LOWER_THIRD_TEMPLATES.includes(v.template) ? v.template : "classic";
  const side = v?.side === "center" || v?.side === "right" ? v.side : "left";
  return {
    template: t,
    title: String(v?.title ?? "").slice(0, 120),
    subtitle: String(v?.subtitle ?? "").slice(0, 160),
    side,
    accent: typeof v?.accent === "string" && /^#[0-9a-f]{3,8}$/i.test(v.accent) ? v.accent : undefined,
  };
}
