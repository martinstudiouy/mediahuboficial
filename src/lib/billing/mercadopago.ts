import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type Interval, type PaidPlan, isInterval, isPaidPlan } from "./prices";

/**
 * Mercado Pago (suscripciones / preapproval). Todo corre en el servidor: el
 * Access Token y la clave de Supabase nunca llegan al navegador.
 */
const MP_API = "https://api.mercadopago.com";

export const mpConfigured = () =>
  Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);

export const mpCurrency = () => (process.env.MERCADOPAGO_CURRENCY ?? "UYU").toUpperCase();

export async function mp<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${MP_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`mercadopago ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body as T;
}

export function admin(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Usuario de la sesión (token de Supabase en Authorization) y si es admin del espacio. */
export async function requireWorkspaceAdmin(authHeader: string | null, workspaceId: string) {
  const token = authHeader?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const db = admin();
  const { data: u } = await db.auth.getUser(token);
  if (!u.user) return null;
  const { data: m } = await db.from("workspace_members").select("role").eq("workspace_id", workspaceId).eq("user_id", u.user.id).maybeSingle();
  if (m?.role !== "admin") return null;
  return u.user;
}

export interface Preapproval {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled";
  external_reference?: string;
  init_point?: string;
  next_payment_date?: string;
  date_created?: string;
  payer_id?: number;
  auto_recurring?: { frequency: number; frequency_type: string };
}

/** external_reference = "<workspace>|<plan>|<interval>" */
export function parseRef(ref: string | undefined): { workspaceId: string; plan: PaidPlan; interval: Interval } | null {
  const [workspaceId, plan, interval] = (ref ?? "").split("|");
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId ?? "") || !isPaidPlan(plan) || !isInterval(interval)) return null;
  return { workspaceId, plan, interval };
}

/** Copia el estado de la suscripción de Mercado Pago a la tabla subscriptions. */
export async function syncPreapproval(pre: Preapproval) {
  const ref = parseRef(pre.external_reference);
  if (!ref) return;
  const db = admin();
  const { data: cur } = await db.from("subscriptions").select("provider,provider_subscription_id,status").eq("workspace_id", ref.workspaceId).maybeSingle();
  // Una suscripción vieja que se cancela no pisa a otra nueva del mismo espacio.
  if (cur?.provider === "mercadopago" && cur.provider_subscription_id && cur.provider_subscription_id !== pre.id && pre.status !== "authorized") return;
  const base = { provider: "mercadopago", provider_subscription_id: pre.id, provider_customer_id: pre.payer_id ? String(pre.payer_id) : null, billing_interval: ref.interval, updated_at: new Date().toISOString() };
  let patch: Record<string, unknown>;
  if (pre.status === "authorized") {
    patch = { ...base, plan_id: ref.plan, status: "active", cancel_at_period_end: false, current_period_start: new Date().toISOString(), current_period_end: pre.next_payment_date ?? null };
  } else if (pre.status === "paused") {
    patch = { ...base, status: "past_due" };
  } else if (pre.status === "cancelled") {
    patch = { ...base, plan_id: "free", status: "canceled", cancel_at_period_end: false };
  } else {
    return; // pending: todavía no pagó
  }
  await db.from("subscriptions").update(patch).eq("workspace_id", ref.workspaceId);
}

/**
 * Firma de los webhooks (x-signature: "ts=...,v1=..."): HMAC-SHA256 de
 * "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" con la clave secreta.
 */
export function validSignature(signature: string | null, requestId: string | null, dataId: string | null): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const parts = Object.fromEntries(signature.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  let manifest = "";
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
