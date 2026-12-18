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
  /** Stickers propios de la diapositiva (anuncios). */
  stickers?: PlacedSticker[];
  /** Diseño libre (editor tipo Canva). Si está, reemplaza título, texto, imagen y stickers. */
  design?: import("@/lib/design/types").Design;
}

/** Estilos de tercio inferior (orador, mensaje, redes). */
export type LowerThirdTemplate = "classic" | "pill" | "bold" | "minimal" | "news" | "split" | "card" | "neon";

/** Lo que dice un tercio inferior y cómo se ve. */
export interface LowerThirdContent {
  template: LowerThirdTemplate;
  /** Nombre del orador o texto principal. */
  title: string;
  /** Cargo, ministerio, @usuario… */
  subtitle?: string;
  side: "left" | "center" | "right";
  /** Color de acento propio (si no, el primario del kit de marca). */
  accent?: string;
}

/** Tercio inferior al aire. */
export interface LowerThirdState extends LowerThirdContent {
  /** Cambia cada vez que se muestra (para repetir la animación de entrada). */
  id: string;
  /** Se oculta solo a esta hora (ms), o nunca. */
  hideAt?: number | null;
}

/**
 * Cómo dibuja la salida una pantalla en particular (no viaja en el estado en vivo):
 * fondo normal, transparente (OBS), verde (croma) o la cámara del equipo, y letras normales o abajo.
 */
export interface OutputOverlay {
  bg: "normal" | "transparent" | "green" | "camera";
  lyrics: "normal" | "lower";
  /** Ocultar anuncios (útil en la transmisión). */
  ann: "show" | "hide";
  /** Cámara elegida (deviceId) para el modo cámara. */
  camera?: string;
}

/** Modos de fusión de una animación sobre el fondo. */
export type OverlayBlend = "screen" | "lighten" | "overlay" | "soft-light" | "normal";

/** Animación que se suma encima de un fondo (Mediahub fase 2: fondos en capas). */
export interface OverlayLayer {
  id: string;
  name: string;
  loop: LoopConfig;
  blend: OverlayBlend;
  /** 0 a 1. */
  opacity: number;
}

/** Fondo simple (sin capas). */
export type BaseBackground =
  | { kind: "loop"; id: string; name: string; loop: LoopConfig }
  | { kind: "media"; id: string; name: string; mediaType: "image" | "video" }
  | { kind: "color"; id: string; name: string; color: string };

/** Sticker ubicado en la salida o en un anuncio. */
export interface PlacedSticker {
  id: string;
  /** Id del catálogo (`src/lib/scene/stickers`). */
  sticker: string;
  /** Posición en una grilla de 3×3: 0 = arriba a la izquierda, 8 = abajo a la derecha. */
  pos: number;
  /** Escala 0,5 a 2. */
  scale: number;
  anim: "none" | "float" | "pulse" | "pop" | "spin" | "swing";
  /** Texto de los stickers de palabras, fijado al colocarlo. */
  text?: string;
}

/** Cuenta regresiva proyectada (distinta del temporizador del escenario). */
export interface CountdownState {
  template: string;
  title: string;
  /** Texto al llegar a cero. */
  doneText: string;
  durationSec: number;
  endsAt: number | null;
  remainingSec: number;
}

/** Fondo en vivo: un loop, un archivo de la biblioteca, un color o degradé, o un fondo con animaciones encima. */
export type Background = BaseBackground | { kind: "layers"; id: string; name: string; base: BaseBackground; overlays: OverlayLayer[] };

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
  nav: { title: string; index: number; total: number; /** Qué lista está al aire (ítem del servicio o algo suelto), para marcarlo en el control remoto. */ key?: string } | null;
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
  /** Cuenta regresiva proyectada. */
  countdown: CountdownState | null;
  /** Stickers sobre la salida. */
  stickers: PlacedSticker[];
  /** Tercio inferior al aire (orador, mensaje, redes). */
  lowerThird?: LowerThirdState | null;
  /** Sonido de los videos en la salida. */
  audio: { muted: boolean; volume: number; /** false = el video se reproduce una vez y queda en el último cuadro. */ loop?: boolean };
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
  countdown: null,
  stickers: [],
  lowerThird: null,
  audio: { muted: false, volume: 1, loop: true },
  updatedAt: 0,
};

/** Algo que el control remoto puede abrir y proyectar sin que esté en el servicio. */
export type RemoteTarget =
  | { kind: "item"; itemId: string }
  | { kind: "song"; songId: string }
  | { kind: "scripture"; reference: string; versionId: string };

/** Pedidos del control remoto a la cabina (la cabina tiene la biblioteca; el celular no). */
export type RemoteRequest =
  | { kind: "catalog" }
  | { kind: "slides"; target: RemoteTarget }
  | { kind: "bible"; versionId: string };

export interface RemoteCatalog {
  services: { id: string; title: string; startsAt: string | null }[];
  serviceId: string | null;
  items: { id: string; kind: string; title: string; color?: string }[];
  songs: { id: string; title: string; author: string }[];
  versions: { id: string; name: string }[];
  bibleVersion: string;
  loops: { id: string; name: string; config: LoopConfig }[];
  media: { id: string; name: string; type: "image" | "video" }[];
  workspaceId: string;
}

export interface RemoteSlides {
  key: string;
  title: string;
  slides: Slide[];
}

export type RemoteCommand =
  | { action: "next" }
  | { action: "prev" }
  | { action: "goto"; index: number }
  | { action: "black" }
  | { action: "logo" }
  | { action: "clearText" }
  | { action: "clearAll" }
  /** Proyecta una diapositiva de un ítem del servicio o de algo suelto (canción, versículo). */
  | { action: "fire"; target: RemoteTarget; index: number }
  /** Cambia el fondo (conserva las animaciones encima) o lo quita con null. */
  | { action: "background"; background: Background | null }
  /** Cambia el servicio abierto en la cabina. */
  | { action: "service"; serviceId: string };

export type LiveMessage =
  | { type: "state"; state: LiveState }
  | { type: "hello" }
  | { type: "command"; command: RemoteCommand }
  | { type: "request"; id: string; request: RemoteRequest }
  | { type: "response"; id: string; data: unknown };
