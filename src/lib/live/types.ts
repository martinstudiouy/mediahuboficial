export interface SlideTheme {
  background: string;
  textColor: string;
  fontScale: number;
  textShadow: boolean;
  align: "center" | "left";
}

export const DEFAULT_THEME: SlideTheme = {
  background: "radial-gradient(120% 120% at 50% 0%, #1d1a16 0%, #050505 70%)",
  textColor: "#ffffff",
  fontScale: 1,
  textShadow: true,
  align: "center",
};

/** Diapositiva lista para renderizar, igual en miniatura, vista previa y salida. */
export interface Slide {
  id: string;
  kind: "lyrics" | "scripture" | "title" | "text";
  /** Líneas principales. */
  lines: string[];
  /** Pie: referencia bíblica, créditos CCLI, etc. */
  footer?: string;
  /** Etiqueta del operador (Verso 1, Coro…). No se proyecta. */
  label?: string;
  subtitle?: string;
}

export interface LiveState {
  slide: Slide | null;
  blackout: boolean;
  logo: boolean;
  clearText: boolean;
  theme: SlideTheme;
  watermark: boolean;
  workspaceName: string;
  updatedAt: number;
}

export const INITIAL_LIVE: LiveState = {
  slide: null,
  blackout: false,
  logo: false,
  clearText: false,
  theme: DEFAULT_THEME,
  watermark: false,
  workspaceName: "",
  updatedAt: 0,
};

export type LiveMessage =
  | { type: "state"; state: LiveState }
  | { type: "hello" };
