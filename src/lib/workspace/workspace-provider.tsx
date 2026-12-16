"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/auth-provider";
import { getDB, getMeta, setMeta } from "@/lib/db/database";
import type { Role, WorkspaceRecord } from "@/lib/db/types";
import { bestPlan, effectivePlan, loadCachedPlanFeatures, parsePlanLimitError, setRemotePlanFeatures, type LimitKind, type PlanId, type SubscriptionInfo } from "@/lib/plans";
import { getSupabase } from "@/lib/supabase/client";
import { SyncEngine } from "@/lib/sync/engine";
import { uid } from "@/lib/utils";

interface WorkspaceValue {
  ready: boolean;
  workspaces: WorkspaceRecord[];
  current: WorkspaceRecord | null;
  plan: PlanId;
  role: Role;
  canEdit: boolean;
  canOperate: boolean;
  select: (id: string) => Promise<void>;
  create: (name: string) => Promise<{ ok: true } | { ok: false; limit: LimitKind | null; message: string }>;
  refresh: () => Promise<void>;
  syncNow: () => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);
const CURRENT_KEY = "current-workspace";

interface MemberRow {
  role: Role;
  workspaces: { id: string; name: string; owner_id: string; subscriptions: SubscriptionInfo | SubscriptionInfo[] | null } | null;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, mode } = useAuth();
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [engine, setEngine] = useState<SyncEngine | null>(null);

  const workspaces = useLiveQuery(() => getDB().workspaces.toArray(), [], [] as WorkspaceRecord[]);

  const refresh = useCallback(async () => {
    if (!user) return;
    const db = getDB();
    if (mode === "local") {
      const existing = await db.workspaces.toArray();
      if (existing.length === 0) {
        await db.workspaces.put({
          id: uid(),
          name: "Mi iglesia",
          owner_id: user.id,
          role: "admin",
          subscription: null,
          plan_hint: "free",
          is_local: true,
        });
      }
      return;
    }
    const supabase = getSupabase();
    loadCachedPlanFeatures();
    if (!supabase || !navigator.onLine) return; // sin conexión: usa la caché
    void supabase
      .from("plans")
      .select("id, features")
      .then(({ data: plans }) => plans && setRemotePlanFeatures(plans as Array<{ id: string; features: string[] }>));
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role, workspaces(id, name, owner_id, subscriptions(plan_id, status, trial_ends_at, current_period_end, provider, billing_interval))")
      .eq("user_id", user.id);
    if (error) return;
    const rows = (data ?? []) as unknown as MemberRow[];
    const records: WorkspaceRecord[] = rows
      .filter((r) => r.workspaces)
      .map((r) => {
        const subRaw = r.workspaces!.subscriptions;
        const subscription = Array.isArray(subRaw) ? (subRaw[0] ?? null) : subRaw;
        return {
          id: r.workspaces!.id,
          name: r.workspaces!.name,
          owner_id: r.workspaces!.owner_id,
          role: r.role,
          subscription,
          plan_hint: effectivePlan(subscription),
          is_local: false,
        };
      });
    // El servidor decide el plan real (los espacios extra heredan el plan pago del dueño).
    await Promise.all(
      records.map(async (r) => {
        const { data: serverPlan } = await supabase.rpc("workspace_plan", { ws: r.id });
        if (serverPlan === "free" || serverPlan === "premium" || serverPlan === "pro") r.plan_hint = serverPlan;
      }),
    );
    await db.transaction("rw", db.workspaces, async () => {
      await db.workspaces.clear();
      await db.workspaces.bulkPut(records);
    });
  }, [user, mode]);

  // Carga inicial: caché local + refresco remoto + espacio elegido.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      await refresh();
      const saved = await getMeta<string>(CURRENT_KEY);
      const list = await getDB().workspaces.toArray();
      if (cancelled) return;
      const chosen = list.find((w) => w.id === saved) ?? list[0] ?? null;
      setCurrentId(chosen?.id ?? null);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, refresh]);

  const current = useMemo(() => workspaces.find((w) => w.id === currentId) ?? null, [workspaces, currentId]);

  // Un motor de sincronización por espacio activo.
  useEffect(() => {
    if (!current) return;
    const e = new SyncEngine(current.is_local ? null : getSupabase(), current.id);
    e.start();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el motor es un sistema externo atado al espacio activo
    setEngine(e);
    return () => {
      e.stop();
      setEngine(null);
    };
  }, [current?.id, current?.is_local]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = useCallback(async (id: string) => {
    await setMeta(CURRENT_KEY, id);
    setCurrentId(id);
  }, []);

  const create = useCallback<WorkspaceValue["create"]>(
    async (name) => {
      if (!user) return { ok: false, limit: null, message: "NOT_AUTHENTICATED" };
      if (mode === "local") {
        const id = uid();
        await getDB().workspaces.put({ id, name, owner_id: user.id, role: "admin", subscription: null, plan_hint: "free", is_local: true });
        await select(id);
        return { ok: true };
      }
      const supabase = getSupabase()!;
      const { data, error } = await supabase.rpc("create_workspace", { p_name: name });
      if (error) return { ok: false, limit: parsePlanLimitError(error.message), message: error.message };
      await refresh();
      await select((data as { id: string }).id);
      return { ok: true };
    },
    [user, mode, refresh, select],
  );

  const plan: PlanId = current ? workspacePlan(current) : "free";
  const role: Role = current?.role ?? "viewer";

  const value = useMemo<WorkspaceValue>(
    () => ({
      ready,
      workspaces,
      current,
      plan,
      role,
      canEdit: role === "admin" || role === "editor",
      canOperate: role !== "viewer",
      select,
      create,
      refresh,
      syncNow: () => void engine?.syncNow(),
    }),
    [ready, workspaces, current, plan, role, select, create, refresh, engine],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/** Plan efectivo de un espacio: su suscripción o lo que informó el servidor (herencia del dueño). */
export function workspacePlan(w: WorkspaceRecord): PlanId {
  if (w.is_local) return "free";
  const own = effectivePlan(w.subscription);
  // Un "pro" del servidor en un espacio en prueba sale de la propia prueba: su vencimiento lo resuelve `effectivePlan`.
  const hint = w.subscription?.status === "trialing" && w.plan_hint === "pro" ? "free" : (w.plan_hint ?? "free");
  return bestPlan(own, hint);
}

export function useWorkspace(): WorkspaceValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace fuera de WorkspaceProvider");
  return ctx;
}
