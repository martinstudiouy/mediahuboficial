import type { LyricStyle } from "@/lib/songs/style";
import type { BrandKitData } from "@/lib/brand/kit";
import type { PassageBreak } from "@/lib/bible/breaks";
import type { TransitionOverride } from "@/lib/live/transitions";
/**
 * Registros locales. Los campos sincronizables usan los mismos nombres que las
 * columnas de Postgres (snake_case) para que la fusión por campo no necesite mapeos.
 */
import type { Background, PlacedSticker } from "@/lib/live/types";
import type { LoopConfig } from "@/lib/loops/presets";
import type { PlanId, SubscriptionInfo } from "@/lib/plans";

export type Role = "admin" | "editor" | "operator" | "viewer";

export interface SyncMeta {
  field_versions: Record<string, number>;
  deleted_at: string | null;
  server_updated_at: string | null;
  /** 1 si hay cambios locales sin subir (Dexie no indexa booleanos). */
  _dirty: 0 | 1;
  /** Se incrementa con cada edición local; evita limpiar _dirty si hubo cambios durante la subida. */
  _rev: number;
  _syncError: string | null;
}

export type SectionType =
  | "verse"
  | "prechorus"
  | "chorus"
  | "bridge"
  | "intro"
  | "interlude"
  | "outro"
  | "tag"
  | "other";

export interface SongSection {
  id: string;
  type: SectionType;
  label: string;
  /** Texto de la sección. Una línea vacía fuerza un corte de diapositiva. */
  text: string;
  /** Estilo de toda la sección (pisa el de la canción). */
  style?: LyricStyle;
  /** Estilo por diapositiva de la sección (clave = posición dentro de la sección). */
  slide_styles?: Record<string, LyricStyle>;
  /** Líneas por diapositiva solo para esta sección (pisa la preferencia general). */
  lines_per_slide?: number;
}

export interface Arrangement {
  id: string;
  name: string;
  /** IDs de secciones en orden; pueden repetirse (Coro, Verso 2, Coro…). */
  order: string[];
}

export interface Song extends SyncMeta {
  id: string;
  workspace_id: string;
  title: string;
  author: string;
  key: string;
  bpm: number | null;
  ccli: string;
  tags: string[];
  sections: SongSection[];
  arrangements: Arrangement[];
  notes: string;
  /** Estilo de la canción (pisa el kit de marca). */
  style?: LyricStyle;
}

/** Transición propia del ítem y, por diapositiva, de cada una (clave = id de la diapositiva). */
export interface ItemTransitions {
  transition?: TransitionOverride;
  slide_transitions?: Record<string, TransitionOverride>;
}

export type ServiceItem = ItemTransitions & (
  | { id: string; kind: "header"; title: string; color: string; duration_sec: number }
  | { id: string; kind: "song"; song_id: string; arrangement_id: string | null; duration_sec: number }
  | { id: string; kind: "scripture"; reference: string; version_id: string; duration_sec: number; /** Cortes propios por frase; sin esto el pasaje se divide solo. */ breaks?: PassageBreak[] }
  | { id: string; kind: "title"; title: string; subtitle: string; duration_sec: number }
  | { id: string; kind: "note"; text: string; duration_sec: number }
  /** Imagen, video o loop de la biblioteca, a pantalla completa. */
  | { id: string; kind: "media"; source: "file" | "loop"; ref_id: string; name: string; duration_sec: number }
  /** Rotación de anuncios: cada anuncio es una diapositiva. */
  | { id: string; kind: "deck"; deck_id: string; name: string; duration_sec: number }
);

export interface Service extends SyncMeta {
  id: string;
  workspace_id: string;
  title: string;
  starts_at: string | null;
  items: ServiceItem[];
  notes: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  owner_id: string;
  role: Role;
  subscription: SubscriptionInfo | null;
  /** Plan efectivo calculado al cachear; se recalcula al leer. */
  plan_hint: PlanId;
  is_local: boolean;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export type SyncTable = "songs" | "services";
export type SyncRecord = Song | Service;

/**
 * Biblioteca (medios, loops y anuncios). Se guarda en IndexedDB y, con sesión en la nube,
 * se sincroniza con Supabase: gana el registro con `updated_at` más nuevo y las bajas son lógicas.
 * Los archivos viajan aparte, por Supabase Storage.
 */
export interface LibraryMeta {
  updated_at: string;
  deleted_at?: string | null;
  server_updated_at?: string | null;
  /** 1 si hay cambios locales sin subir. */
  _dirty?: 0 | 1;
  _syncError?: string | null;
}

export type LibraryTable = "folders" | "loops" | "decks" | "media" | "brand" | "templates";

/** Plantilla de diseño o tercio inferior guardado por la iglesia (fase 3). */
export interface DesignTemplateRecord extends LibraryMeta {
  id: string;
  workspace_id: string;
  name: string;
  kind: "announcement" | "lower_third";
  data: import("@/lib/design/types").DesignTemplateData;
  created_at: string;
}

/** Kit de marca del espacio (uno por espacio: id = id del espacio). */
export interface BrandKitRecord extends LibraryMeta, BrandKitData {
  id: string;
  workspace_id: string;
  created_at: string;
}

/** Carpeta de la biblioteca de medios (hasta 2 niveles). */
export interface FolderRecord extends LibraryMeta {
  id: string;
  workspace_id: string;
  parent_id: string | null;
  name: string;
  color: string;
  sort: number;
  created_at: string;
}

export interface MediaRecord extends LibraryMeta {
  id: string;
  workspace_id: string;
  name: string;
  /** font = tipografía del kit de marca; bible = Biblia importada (ninguna se muestra en la biblioteca). */
  type: "image" | "video" | "font" | "bible";
  mime: string;
  size: number;
  /** null mientras el archivo de otro equipo no se descargó. */
  blob: Blob | null;
  /** Miniatura JPEG pequeña para la bandeja de medios. */
  thumb: Blob | null;
  has_thumb?: boolean;
  /** true cuando el archivo ya está en Storage. */
  uploaded?: boolean;
  folder_id?: string | null;
  /** Datos extra por tipo (p. ej. abreviatura e idioma de una Biblia importada). */
  meta?: Record<string, unknown>;
  /** 1 si el archivo de este equipo falta subir a Storage. */
  _needsUpload?: 0 | 1;
  created_at: string;
}

export interface LoopRecord extends LibraryMeta {
  id: string;
  workspace_id: string;
  name: string;
  config: LoopConfig;
  folder_id?: string | null;
  created_at: string;
}

export interface AnnouncementSlide {
  id: string;
  title: string;
  body: string;
  /** Imagen de la biblioteca de medios. */
  media_id: string | null;
  layout: "text" | "image" | "split";
  background: Background | null;
  /** Stickers sobre el anuncio (fase 2). */
  stickers?: PlacedSticker[];
  /** Diseño libre (fase 3, editor tipo Canva). Si está, reemplaza lo anterior. */
  design?: import("@/lib/design/types").Design;
}

export interface AnnouncementDeck extends LibraryMeta {
  id: string;
  workspace_id: string;
  name: string;
  interval_sec: number;
  slides: AnnouncementSlide[];
  folder_id?: string | null;
  created_at: string;
}
