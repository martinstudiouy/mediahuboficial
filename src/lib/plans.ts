/**
 * Planes y límites. Espejo de la tabla `plans` del servidor: la UI los usa para
 * anticipar avisos, pero el control real lo hacen los triggers de Postgres.
 */
export type PlanId = "free" | "premium" | "pro";

export type Feature =
  | "presentation"
  | "offline"
  | "announcements"
  | "loops"
  | "stage"
  | "remote"
  | "ai_basic"
  | "ai_live"
  | "ai_translate"
  | "loop_creator"
  | "ai_planner"
  | "streaming"
  | "events"
  | "teams"
  | "multi_campus"
  | "priority_support";

export interface Plan {
  id: PlanId;
  name: string;
  priceMonthlyUsd: number;
  priceYearlyUsd: number;
  maxMembers: number | null;
  maxSongs: number | null;
  maxWorkspacesPerOwner: number | null;
  maxBibleVersions: number | null;
  storageMb: number;
  aiMonthlyRequests: number;
  watermark: boolean;
  features: readonly Feature[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceMonthlyUsd: 0,
    priceYearlyUsd: 0,
    maxMembers: 1,
    maxSongs: 50,
    maxWorkspacesPerOwner: 1,
    maxBibleVersions: 2,
    storageMb: 500,
    aiMonthlyRequests: 0,
    watermark: true,
    features: ["presentation", "offline"],
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceMonthlyUsd: 8,
    priceYearlyUsd: 80,
    maxMembers: 5,
    maxSongs: null,
    maxWorkspacesPerOwner: 1,
    maxBibleVersions: null,
    storageMb: 10240,
    aiMonthlyRequests: 100,
    watermark: false,
    features: ["presentation", "offline", "announcements", "loops", "stage", "remote", "ai_basic"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceMonthlyUsd: 20,
    priceYearlyUsd: 200,
    maxMembers: null,
    maxSongs: null,
    maxWorkspacesPerOwner: null,
    maxBibleVersions: null,
    storageMb: 102400,
    aiMonthlyRequests: 2000,
    watermark: false,
    features: [
      "presentation", "offline", "announcements", "loops", "stage", "remote", "ai_basic",
      "ai_live", "ai_translate", "loop_creator", "ai_planner", "streaming", "events", "teams",
      "multi_campus", "priority_support",
    ],
  },
};

export const TRIAL_DAYS = 14;

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "incomplete";

export interface SubscriptionInfo {
  plan_id: PlanId;
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
}

/** Misma regla que `public.workspace_plan()` en Postgres. */
export function effectivePlan(sub: SubscriptionInfo | null, now: Date = new Date()): PlanId {
  if (!sub) return "free";
  if (sub.status === "trialing" && sub.trial_ends_at && new Date(sub.trial_ends_at) > now) return "pro";
  if (sub.status === "active" || sub.status === "past_due") return sub.plan_id;
  return "free";
}

export function trialDaysLeft(sub: SubscriptionInfo | null, now: Date = new Date()): number | null {
  if (!sub || sub.status !== "trialing" || !sub.trial_ends_at) return null;
  const ms = new Date(sub.trial_ends_at).getTime() - now.getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

export function hasFeature(plan: PlanId, feature: Feature): boolean {
  return PLANS[plan].features.includes(feature);
}

export type LimitKind = "songs" | "members" | "workspaces" | "bible_versions" | "storage";

export function canAdd(plan: PlanId, kind: LimitKind, currentCount: number): boolean {
  const p = PLANS[plan];
  const limit =
    kind === "songs" ? p.maxSongs
    : kind === "members" ? p.maxMembers
    : kind === "workspaces" ? p.maxWorkspacesPerOwner
    : kind === "storage" ? null // se controla en el servidor por bytes, no por cantidad
    : p.maxBibleVersions;
  return limit === null || currentCount < limit;
}

/** Traduce un error del servidor `PLAN_LIMIT:<tipo>` al tipo de límite. */
export function parsePlanLimitError(message: string | undefined | null): LimitKind | null {
  const match = message?.match(/PLAN_LIMIT:(songs|members|workspaces|bible_versions|storage)/);
  return (match?.[1] as LimitKind | undefined) ?? null;
}
