import type { LyricStyle } from "@/lib/songs/style";
import type { LoopConfig } from "@/lib/loops/presets";
import { DEFAULT_KIT, type BrandKitData } from "@/lib/brand/kit";
import { DEFAULT_TRANSITION, type TransitionOverride, type TransitionSpec } from "./transitions";

/** Grupo de la diapositiva: decide el color de la etiqueta en la grilla del operador. */
export type SlideGroup =
  | "verse"
  | "prechorus"
  | "chorus"
  | "bridge"
  | "intro"
  | "interlude"
  | "outro"
  | "tag"
  | "other"
  | "scripture"
  | "title"
  | "announcement";

/** Diapositiva lista para renderizar, igual en miniatura, vista previa y salida. */
export interface Slide {
  id: string;
  kind: "lyrics" | "scripture" | "title" | "text" | "announcement";
  /** Líneas principales. */
  lines: string[];
  /** Pie: referencia bíblica, créditos CCLI, etc. */
  footer?: string;
  /** Etiqueta del operador (Verso 1, Coro…). No se proyecta. */
  label?: string;
  group?: SlideGroup;
  subtitle?: string;
  /** Imagen de un anuncio (id del archivo en la biblioteca de medios de este equipo). */
  mediaId?: string;
  /** Fondo propio de la diapositiva (anuncios); si no hay, usa el fondo en vivo. */
  background?: Background | null;
  /** Diseño de un anuncio: solo texto, imagen completa o imagen + texto. */
  layout?: "text" | "image" | "split";
  /** Transición propia (del ítem del servicio o de esta diapositiva); pisa la global. */
  transition?: TransitionOverride;
  /** Estilo de letra (canción → sección → diapositiva), sobre el kit de marca. */
  style?: LyricStyle;
  /** Origen en la canción: sección y posición (para editar desde la cabina). */
  ref?: { sectionId: string; index: number };
}

/** Fondo en vivo: un loop generativo o un archivo (imagen/video) de la biblioteca local. */
export type Background =
  | { kind: "loop"; id: string; name: string; loop: LoopConfig }
  | { kind: "media"; id: string; name: string; mediaType: "image" | "video" }
  | { kind: "color"; id: string; name: string; color: string };

export interface TimerState {
  label: string;
  durationSec: number;
  /** Momento (ms) en que termina si está corriendo. */
  endsAt: number | null;
  /** Segundos restantes cuando está en pausa. */
  remainingSec: number;
}

export interface RotationState {
  deckId: string;
  name: string;
  intervalSec: number;
  index: number;
  total: number;
}

export interface LiveState {
  slide: Slide | null;
  /** Siguiente diapositiva (para la vista de escenario y el control remoto). */
  next: Slide | null;
  /** Posición en el ítem actual. */
  nav: { title: string; index: number; total: number } | null;
  background: Background | null;
  blackout: boolean;
  logo: boolean;
  clearText: boolean;
  /** Kit de marca: tipografías, colores, logos y estilos de texto. */
  brand: BrandKitData;
  watermark: boolean;
  workspaceName: string;
  /** Mensaje para la vista de escenario (no se proyecta). */
  stageMessage: string;
  timer: TimerState | null;
  rotation: RotationState | null;
  /** Sección del servicio al aire (solo para el operador y, si se activa, el escenario). Nunca se proyecta. */
  section: { title: string; color: string } | null;
  /** El escenario muestra la sección actual. */
  stageShowSection: boolean;
  /** Transición global elegida en la salida. */
  transition: TransitionSpec;
  /** El plan permite transiciones avanzadas y animación de texto. */
  transitionsAdvanced: boolean;
  updatedAt: number;
}

export const INITIAL_LIVE: LiveState = {
  slide: null,
  next: null,
  nav: null,
  background: null,
  blackout: false,
  logo: false,
  clearText: false,
  brand: DEFAULT_KIT,
  watermark: false,
  workspaceName: "",
  stageMessage: "",
  timer: null,
  rotation: null,
  section: null,
  stageShowSection: false,
  transition: DEFAULT_TRANSITION,
  transitionsAdvanced: false,
  updatedAt: 0,
};

export type RemoteCommand =
  | { action: "next" }
  | { action: "prev" }
  | { action: "goto"; index: number }
  | { action: "black" }
  | { action: "logo" }
  | { action: "clearText" }
  | { action: "clearAll" };

export type LiveMessage =
  | { type: "state"; state: LiveState }
  | { type: "hello" }
  | { type: "command"; command: RemoteCommand };
