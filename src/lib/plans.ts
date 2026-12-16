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
  // Mediahub 2.0: cada función nueva tiene su permiso; el reparto se edita en la tabla `plans`.
  | "library_folders"
  | "service_sections"
  | "canva_import"
  | "brand_kit"
  | "brand_kit_canva"
  | "loops_cinematic"
  | "loops_layers"
  | "loop_export_4k"
  | "transitions_basic"
  | "transitions_advanced"
  | "text_animations"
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
  /** Rotaciones de anuncios (null = sin tope). */
  maxAnnouncementDecks: number | null;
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
    maxAnnouncementDecks: 1,
    storageMb: 500,
    aiMonthlyRequests: 0,
    watermark: true,
    features: ["presentation", "offline", "announcements", "loops", "library_folders", "service_sections", "transitions_basic", "brand_kit", "canva_import"],
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceMonthlyUsd: 8,
    priceYearlyUsd: 80,
    maxMembers: 5,
    maxSongs: null,
    maxWorkspacesPerOwner: 3,
    maxBibleVersions: null,
    maxAnnouncementDecks: null,
    storageMb: 10240,
    aiMonthlyRequests: 100,
    watermark: false,
    features: [
      "presentation", "offline", "announcements", "loops", "stage", "remote", "ai_basic",
      "library_folders", "service_sections", "transitions_basic", "transitions_advanced", "text_animations",
      "brand_kit", "brand_kit_canva", "canva_import", "loops_cinematic", "loops_layers",
    ],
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
    maxAnnouncementDecks: null,
    storageMb: 102400,
    aiMonthlyRequests: 2000,
    watermark: false,
    features: [
      "presentation", "offline", "announcements", "loops", "stage", "remote", "ai_basic",
      "ai_live", "ai_translate", "loop_creator", "ai_planner", "streaming", "events", "teams",
      "multi_campus", "priority_support",
      "library_folders", "service_sections", "transitions_basic", "transitions_advanced", "text_animations",
      "brand_kit", "brand_kit_canva", "canva_import", "loops_cinematic", "loops_layers", "loop_export_4k",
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
  provider?: "stripe" | "mercadopago" | null;
  billing_interval?: "month" | "year" | null;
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

/**
 * Permisos leídos de la tabla `plans` del servidor. Si existen, mandan sobre los de este archivo:
 * así cambiar qué incluye cada plan es editar una fila, sin publicar una versión nueva.
 */
const remoteFeatures = new Map<PlanId, readonly string[]>();
const PLAN_CACHE_KEY = "mediahub-plan-features";

export function setRemotePlanFeatures(rows: Array<{ id: string; features: string[] }>): void {
  for (const r of rows) if (r.id in PLANS) remoteFeatures.set(r.id as PlanId, r.features);
  try {
    localStorage.setItem(PLAN_CACHE_KEY, JSON.stringify(rows));
  } catch {
    // sin almacenamiento: queda en memoria
  }
}

/** Carga los permisos guardados la última vez (para usar sin conexión). */
export function loadCachedPlanFeatures(): void {
  try {
    const raw = localStorage.getItem(PLAN_CACHE_KEY);
    if (raw) for (const r of JSON.parse(raw) as Array<{ id: string; features: string[] }>) if (r.id in PLANS) remoteFeatures.set(r.id as PlanId, r.features);
  } catch {
    // caché dañada: se ignora
  }
}

export function hasFeature(plan: PlanId, feature: Feature): boolean {
  return (remoteFeatures.get(plan) ?? PLANS[plan].features).includes(feature);
}

export const PLAN_RANK: Record<PlanId, number> = { free: 0, premium: 1, pro: 2 };

export function bestPlan(...plans: PlanId[]): PlanId {
  return plans.reduce<PlanId>((best, p) => (PLAN_RANK[p] > PLAN_RANK[best] ? p : best), "free");
}

/** Plan más barato que incluye la función (para la coronita). null si ninguno la incluye. */
export function requiredPlan(feature: Feature): PlanId | null {
  for (const id of ["free", "premium", "pro"] as const) if (hasFeature(id, feature)) return id;
  return null;
}

export type LimitKind = "songs" | "members" | "workspaces" | "bible_versions" | "storage" | "decks";

export function canAdd(plan: PlanId, kind: LimitKind, currentCount: number): boolean {
  const p = PLANS[plan];
  const limit =
    kind === "songs" ? p.maxSongs
    : kind === "members" ? p.maxMembers
    : kind === "workspaces" ? p.maxWorkspacesPerOwner
    : kind === "decks" ? p.maxAnnouncementDecks
    : kind === "storage" ? null // se controla en el servidor por bytes, no por cantidad
    : p.maxBibleVersions;
  return limit === null || currentCount < limit;
}

/** Traduce un error del servidor `PLAN_LIMIT:<tipo>` al tipo de límite. */
export function parsePlanLimitError(message: string | undefined | null): LimitKind | null {
  const match = message?.match(/PLAN_LIMIT:(songs|members|workspaces|bible_versions|storage)/);
  return (match?.[1] as LimitKind | undefined) ?? null;
}
