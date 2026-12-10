/**
 * Registros locales. Los campos sincronizables usan los mismos nombres que las
 * columnas de Postgres (snake_case) para que la fusión por campo no necesite mapeos.
 */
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
}

export type ServiceItem =
  | { id: string; kind: "song"; song_id: string; arrangement_id: string | null; duration_sec: number }
  | { id: string; kind: "scripture"; reference: string; version_id: string; duration_sec: number }
  | { id: string; kind: "title"; title: string; subtitle: string; duration_sec: number }
  | { id: string; kind: "note"; text: string; duration_sec: number };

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
