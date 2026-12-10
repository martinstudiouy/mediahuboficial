/**
 * Estado global de guardado y sincronización, consumido con useSyncExternalStore.
 */
export type SaveState = "saved" | "saving" | "syncing" | "offline" | "error" | "local";

export interface SyncSnapshot {
  save: SaveState;
  pending: number;
  lastSyncedAt: number | null;
  planLimit: string | null;
  error: string | null;
}

let snapshot: SyncSnapshot = { save: "saved", pending: 0, lastSyncedAt: null, planLimit: null, error: null };
const listeners = new Set<() => void>();

export function getSyncSnapshot(): SyncSnapshot {
  return snapshot;
}

export function setSyncSnapshot(patch: Partial<SyncSnapshot>): void {
  const next = { ...snapshot, ...patch };
  if (
    next.save === snapshot.save &&
    next.pending === snapshot.pending &&
    next.lastSyncedAt === snapshot.lastSyncedAt &&
    next.planLimit === snapshot.planLimit &&
    next.error === snapshot.error
  ) {
    return;
  }
  snapshot = next;
  for (const l of listeners) l();
}

export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const SERVER_SNAPSHOT: SyncSnapshot = { save: "saved", pending: 0, lastSyncedAt: null, planLimit: null, error: null };
export function getServerSyncSnapshot(): SyncSnapshot {
  return SERVER_SNAPSHOT;
}
