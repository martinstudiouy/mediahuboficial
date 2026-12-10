import type { SyncMeta } from "@/lib/db/types";

/** Campos que nunca se fusionan por versión. */
export const SYSTEM_FIELDS = new Set([
  "id",
  "workspace_id",
  "field_versions",
  "server_updated_at",
  "created_at",
  "created_by",
  "updated_by",
  "_dirty",
  "_rev",
  "_syncError",
]);

type Row = Pick<SyncMeta, "field_versions"> & { server_updated_at?: string | null; workspace_id?: string };

/**
 * Fusión "última escritura gana por campo".
 * `local` puede tener cambios sin subir; `remote` viene del servidor.
 * Devuelve el registro resultante y si aún quedan campos locales más nuevos que el remoto.
 */
export function mergeByField<T extends Row>(local: T | undefined, remote: T): { merged: T; localAhead: boolean } {
  if (!local) return { merged: { ...remote }, localAhead: false };

  const localRec = local as unknown as Record<string, unknown>;
  const remoteRec = remote as unknown as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...localRec };
  const versions: Record<string, number> = { ...(local.field_versions ?? {}) };
  const remoteVersions = remote.field_versions ?? {};
  let localAhead = false;

  const keys = new Set([...Object.keys(remoteRec), ...Object.keys(remoteVersions)]);
  for (const key of keys) {
    if (SYSTEM_FIELDS.has(key)) continue;
    const rv = remoteVersions[key] ?? 0;
    const lv = versions[key] ?? 0;
    if (rv >= lv) {
      if (key in remoteRec) merged[key] = remoteRec[key];
      if (key in remoteVersions) versions[key] = rv;
    } else {
      localAhead = true;
    }
  }
  // Campos locales con versión que el remoto ni menciona: siguen pendientes.
  for (const [key, lv] of Object.entries(versions)) {
    if (!(key in remoteVersions) && lv > 0 && !SYSTEM_FIELDS.has(key)) localAhead = true;
  }

  merged.field_versions = versions;
  merged.server_updated_at = remote.server_updated_at ?? local.server_updated_at ?? null;
  merged.workspace_id = remote.workspace_id ?? local.workspace_id;
  return { merged: merged as unknown as T, localAhead };
}

/** Aplica un parche local marcando la versión de cada campo tocado. */
export function applyLocalPatch<T extends Row & { _rev: number }>(
  record: T,
  patch: Partial<T>,
  now: number = Date.now(),
): T {
  const versions = { ...(record.field_versions ?? {}) };
  for (const key of Object.keys(patch)) {
    if (SYSTEM_FIELDS.has(key)) continue;
    // Garantiza monotonía aunque el reloj retroceda.
    versions[key] = Math.max(now, (versions[key] ?? 0) + 1);
  }
  return { ...record, ...patch, field_versions: versions, _dirty: 1, _rev: (record._rev ?? 0) + 1, _syncError: null };
}

/** Quita los campos solo-locales antes de enviar al servidor. */
export function toRemote(record: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key.startsWith("_") || key === "server_updated_at") continue;
    out[key] = value;
  }
  return out;
}

/** Convierte una fila del servidor en registro local limpio. */
export function fromRemote<T>(row: Record<string, unknown>): T {
  return {
    ...row,
    field_versions: (row.field_versions as Record<string, number>) ?? {},
    _dirty: 0,
    _rev: 0,
    _syncError: null,
  } as T;
}
