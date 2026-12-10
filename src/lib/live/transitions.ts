/**
 * Transiciones entre diapositivas y animaciones de entrada del texto.
 *
 * Se configuran en tres niveles y gana el más específico: global (selector de la salida),
 * por ítem del servicio y por diapositiva. El operador resuelve los dos últimos al armar
 * las diapositivas (`slide.transition`); la salida mezcla eso con el global del estado en vivo.
 */

export const TRANSITION_KINDS = ["cut", "fade", "dissolve", "through-black", "slide", "push", "zoom", "blur", "wipe"] as const;
export type TransitionKind = (typeof TRANSITION_KINDS)[number];

export const TEXT_ANIMATIONS = ["none", "rise", "lines", "words", "typewriter", "scale"] as const;
export type TextAnimation = (typeof TEXT_ANIMATIONS)[number];

export const EASINGS = ["ease-out", "ease-in-out", "linear", "smooth"] as const;
export type Easing = (typeof EASINGS)[number];

export interface TransitionSpec {
  kind: TransitionKind;
  /** Segundos, de 0 a 2. */
  duration: number;
  easing: Easing;
  text: TextAnimation;
}

/** Ajuste parcial que pisa al nivel de arriba (ítem o diapositiva). */
export type TransitionOverride = Partial<TransitionSpec>;

export const DEFAULT_TRANSITION: TransitionSpec = { kind: "fade", duration: 0.5, easing: "ease-out", text: "none" };

/** Plan gratuito: corte, fundido, disolver y a través de negro. El resto es Premium. */
export const BASIC_KINDS: readonly TransitionKind[] = ["cut", "fade", "dissolve", "through-black"];

export const MAX_DURATION = 2;

export function isBasicKind(kind: TransitionKind): boolean {
  return BASIC_KINDS.includes(kind);
}

export function clampDuration(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_TRANSITION.duration;
  return Math.round(Math.max(0, Math.min(MAX_DURATION, n)) * 100) / 100;
}

/** Quita claves vacías o inválidas para no guardar basura en el servicio. */
export function cleanOverride(o: TransitionOverride | undefined | null): TransitionOverride | undefined {
  if (!o) return undefined;
  const out: TransitionOverride = {};
  if (o.kind && (TRANSITION_KINDS as readonly string[]).includes(o.kind)) out.kind = o.kind;
  if (typeof o.duration === "number") out.duration = clampDuration(o.duration);
  if (o.easing && (EASINGS as readonly string[]).includes(o.easing)) out.easing = o.easing;
  if (o.text && (TEXT_ANIMATIONS as readonly string[]).includes(o.text)) out.text = o.text;
  return Object.keys(out).length ? out : undefined;
}

/** Une niveles: cada uno pisa al anterior. */
export function mergeTransition(...levels: Array<TransitionOverride | undefined | null>): TransitionSpec {
  let spec: TransitionSpec = { ...DEFAULT_TRANSITION };
  for (const l of levels) {
    const c = cleanOverride(l);
    if (c) spec = { ...spec, ...c };
  }
  return spec;
}

/**
 * Lo que la salida realmente anima: respeta el plan y "reducir movimiento".
 * Sin plan avanzado, las transiciones premium se vuelven fundido y el texto no se anima.
 */
export function effectiveTransition(spec: TransitionSpec, opts: { advanced: boolean; reducedMotion: boolean }): TransitionSpec {
  if (opts.reducedMotion) {
    return { kind: spec.kind === "cut" ? "cut" : "fade", duration: Math.min(spec.duration, 0.2), easing: "ease-out", text: "none" };
  }
  if (!opts.advanced) {
    return { ...spec, kind: isBasicKind(spec.kind) ? spec.kind : "fade", text: "none" };
  }
  return spec;
}

/** Curvas de aceleración para framer-motion (cubic-bezier). */
export function easingCurve(e: Easing): [number, number, number, number] | "linear" {
  switch (e) {
    case "linear":
      return "linear";
    case "ease-in-out":
      return [0.65, 0, 0.35, 1];
    case "smooth":
      return [0.22, 1, 0.36, 1];
    default:
      return [0.16, 1, 0.3, 1];
  }
}

/** Divide el texto para las animaciones por palabra o por letra; un texto muy largo usa palabras. */
export const TYPEWRITER_MAX_CHARS = 280;
