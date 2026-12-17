/**
 * Diseño libre (editor tipo Canva) de los anuncios.
 *
 * Un diseño es una lista de elementos sobre un lienzo 16:9. Posición y tamaño van en
 * porcentaje del lienzo (0 a 100), así el mismo diseño se ve igual en la miniatura,
 * en la vista previa y en el proyector. El texto se mide en % del alto (cqh).
 * El primer elemento de la lista queda al fondo y el último adelante.
 */

export type DesignElementType = "text" | "shape" | "image" | "sticker";
export type ShapeKind = "rect" | "ellipse" | "triangle" | "line" | "star" | "diamond";
export type EnterAnimation = "none" | "fade" | "rise" | "drop" | "pop" | "slide-left" | "slide-right" | "blur";
export type TextAlign = "left" | "center" | "right";

export interface DesignElement {
  id: string;
  type: DesignElementType;
  /** Nombre en la lista de capas (si no, se usa el texto o el tipo). */
  name?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Grados, en sentido horario. */
  rotation: number;
  /** 0 a 1. */
  opacity: number;
  hidden?: boolean;
  locked?: boolean;
  /** Animación de entrada en la salida. */
  anim?: EnterAnimation;
  /** Demora de la animación, en segundos. */
  delay?: number;

  // ── Texto ──
  text?: string;
  /** "heading" o "body" = tipografías del kit de marca; si no, familia de Google Fonts. */
  font?: string;
  /** Tamaño en % del alto del lienzo. */
  size?: number;
  weight?: number;
  color?: string;
  align?: TextAlign;
  italic?: boolean;
  uppercase?: boolean;
  lineHeight?: number;
  /** En em. */
  letterSpacing?: number;
  shadow?: boolean;

  // ── Forma ──
  shape?: ShapeKind;
  fill?: string;
  /** Segundo color: si está, el relleno es un degradé. */
  fill2?: string;
  /** Ángulo del degradé en grados. */
  gradientAngle?: number;
  stroke?: string;
  /** Grosor del borde en % del alto del lienzo. */
  strokeWidth?: number;
  /** Esquinas redondeadas en % del lado menor (0 a 50). Formas rectangulares e imágenes. */
  radius?: number;

  // ── Imagen ──
  mediaId?: string;
  fit?: "cover" | "contain";

  // ── Sticker ──
  sticker?: string;
  stickerText?: string;
}

export type Design = DesignElement[];

/** Plantilla guardada por la iglesia (anuncio) o tercio inferior guardado. */
export interface DesignTemplateData {
  elements?: Design;
  /** Fondo de la plantilla (mismo formato que el de la diapositiva). */
  background?: unknown;
  /** Tercio inferior guardado (orador, mensaje, redes). */
  lowerThird?: import("@/lib/live/types").LowerThirdContent;
}
