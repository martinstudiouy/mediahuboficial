/**
 * Motor de sincronización en segundo plano.
 * - Sube registros con _dirty=1 mediante la RPC `sync_upsert` (fusión por campo en el servidor).
 * - Descarga cambios por cursor `server_updated_at` con solapamiento de 5 s.
 * - Se dispara tras escrituras locales, al volver la conexión, cada 30 s y por Realtime.
 */
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { getDB, getMeta, setMeta } from "@/lib/db/database";
import { onLocalWrite } from "@/lib/db/repo";
import type { SyncRecord, SyncTable } from "@/lib/db/types";
import { parsePlanLimitError } from "@/lib/plans";
import { LIBRARY_TABLES, REMOTE_TABLE, countLibraryPending, pullLibrary, pushLibrary } from "./library";
import { fromRemote, mergeByField, toRemote } from "./merge";
import { setSyncSnapshot } from "./status";

const TABLES: SyncTable[] = ["songs", "services"];
const PAGE = 500;
const OVERLAP_MS = 5000;
const INTERVAL_MS = 30_000;
const WRITE_DEBOUNCE_MS = 800;

function tableOf(name: SyncTable) {
  const db = getDB();
  return name === "songs" ? db.songs : db.services;
}

function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error);
  return /fetch|network|Failed to fetch|Load failed|timeout/i.test(msg);
}

async function countPending(workspaceId: string): Promise<number> {
  let total = 0;
  for (const name of TABLES) {
    total += await tableOf(name).where({ workspace_id: workspaceId, _dirty: 1 }).count();
  }
  return total + (await countLibraryPending(workspaceId));
}

export class SyncEngine {
  private running = false;
  private queued = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private channel: RealtimeChannel | null = null;
  private unsubs: Array<() => void> = [];

  constructor(
    private readonly supabase: SupabaseClient | null,
    private readonly workspaceId: string,
  ) {}

  start(): void {
    const onOnline = () => void this.syncNow();
    const onOffline = () => void this.refreshStatus();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    this.unsubs.push(() => window.removeEventListener("online", onOnline));
    this.unsubs.push(() => window.removeEventListener("offline", onOffline));

    this.unsubs.push(
      onLocalWrite(() => {
        setSyncSnapshot({ save: "saving" });
        if (this.writeTimer) clearTimeout(this.writeTimer);
        this.writeTimer = setTimeout(() => void this.syncNow(), WRITE_DEBOUNCE_MS);
      }),
    );

    if (this.supabase) {
      this.timer = setInterval(() => void this.syncNow(), INTERVAL_MS);
      let channel = this.supabase.channel(`ws-${this.workspaceId}`);
      const remoteTables = [...TABLES, ...LIBRARY_TABLES.map((t) => REMOTE_TABLE[t])];
      for (const table of remoteTables) {
        channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `workspace_id=eq.${this.workspaceId}` }, () => void this.syncNow());
      }
      this.channel = channel.subscribe();
    }
    void this.syncNow();
  }

  stop(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    if (this.timer) clearInterval(this.timer);
    if (this.writeTimer) clearTimeout(this.writeTimer);
    if (this.channel && this.supabase) void this.supabase.removeChannel(this.channel);
  }

  async syncNow(): Promise<void> {
    if (this.running) {
      this.queued = true;
      return;
    }
    this.running = true;
    try {
      if (!this.supabase) {
        // Modo local: todo queda en este equipo.
        setSyncSnapshot({ save: "local", pending: 0 });
        return;
      }
      if (!navigator.onLine) {
        await this.refreshStatus();
        return;
      }
      setSyncSnapshot({ save: "syncing" });
      for (const name of TABLES) await this.push(name);
      for (const name of TABLES) await this.pull(name);
      await pushLibrary(this.supabase, this.workspaceId, isNetworkError);
      await pullLibrary(this.supabase, this.workspaceId);
      setSyncSnapshot({ lastSyncedAt: Date.now(), error: null });
    } catch (error) {
      setSyncSnapshot({ error: isNetworkError(error) ? null : String((error as Error)?.message ?? error) });
    } finally {
      this.running = false;
      await this.refreshStatus();
      if (this.queued) {
        this.queued = false;
        void this.syncNow();
      }
    }
  }

  private async refreshStatus(): Promise<void> {
    if (!this.supabase) {
      setSyncSnapshot({ save: "local", pending: 0 });
      return;
    }
    const pending = await countPending(this.workspaceId);
    const online = navigator.onLine;
    setSyncSnapshot({
      pending,
      save: !online ? "offline" : this.running ? "syncing" : pending > 0 ? "syncing" : "saved",
    });
  }

  private async push(name: SyncTable): Promise<void> {
    const supabase = this.supabase!;
    const dirty = (await tableOf(name).where({ workspace_id: this.workspaceId, _dirty: 1 }).toArray()) as SyncRecord[];
    for (const record of dirty) {
      if (record._syncError?.startsWith("PLAN_LIMIT")) continue; // espera a que mejore el plan
      const sentRev = record._rev;
      const { data, error } = await supabase.rpc("sync_upsert", { p_table: name, p_row: toRemote(record as never) });
      if (error) {
        if (isNetworkError(error)) throw error;
        const limit = parsePlanLimitError(error.message);
        await tableOf(name).update(record.id, { _syncError: limit ? `PLAN_LIMIT:${limit}` : error.message } as never);
        if (limit) setSyncSnapshot({ planLimit: limit });
        continue;
      }
      const remote = fromRemote<SyncRecord>(data as Record<string, unknown>);
      await getDB().transaction("rw", tableOf(name), async () => {
        const current = (await tableOf(name).get(record.id)) as SyncRecord | undefined;
        if (current && current._rev !== sentRev) {
          // Hubo ediciones durante la subida: fusiona y deja pendiente.
          const { merged } = mergeByField(current as never, remote as never);
          await tableOf(name).put({ ...(merged as SyncRecord), _dirty: 1, _rev: current._rev } as never);
        } else {
          await tableOf(name).put(remote as never);
        }
      });
    }
  }

  private async pull(name: SyncTable): Promise<void> {
    const supabase = this.supabase!;
    const cursorKey = `cursor:${this.workspaceId}:${name}`;
    let cursor = (await getMeta<string>(cursorKey)) ?? "1970-01-01T00:00:00Z";
    for (;;) {
      const since = new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString();
      const { data, error } = await supabase
        .from(name)
        .select("*")
        .eq("workspace_id", this.workspaceId)
        .gt("server_updated_at", since)
        .order("server_updated_at", { ascending: true })
        .limit(PAGE);
      if (error) throw error;
      const rows = (data ?? []) as Record<string, unknown>[];
      if (rows.length === 0) break;

      await getDB().transaction("rw", tableOf(name), async () => {
        for (const row of rows) {
          const remote = fromRemote<SyncRecord>(row);
          const local = (await tableOf(name).get(remote.id)) as SyncRecord | undefined;
          if (local && local._dirty) {
            const { merged, localAhead } = mergeByField(local as never, remote as never);
            await tableOf(name).put({ ...(merged as SyncRecord), _dirty: localAhead ? 1 : 0, _rev: local._rev } as never);
          } else {
            await tableOf(name).put(remote as never);
          }
        }
      });

      const last = rows[rows.length - 1].server_updated_at as string;
      if (last === cursor) break; // sin avance: evita bucles dentro de la ventana de solapamiento
      cursor = last;
      await setMeta(cursorKey, cursor);
      if (rows.length < PAGE) break;
    }
  }
}
