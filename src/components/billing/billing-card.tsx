"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PRICES, type Interval, type PaidPlan } from "@/lib/billing/prices";
import { useI18n } from "@/lib/i18n";
import type { PlanId, SubscriptionInfo } from "@/lib/plans";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const fmt = (n: number) => `$ ${n.toLocaleString("es-UY")}`;
const label = (p: PlanId | PaidPlan) => (p === "pro" ? "Pro" : "Premium");

/** Pasar a Premium/Pro con Mercado Pago, o cancelar la suscripción. Solo admins en modo nube. */
export function BillingCard({ workspaceId, plan, subscription }: { workspaceId: string; plan: PlanId; subscription: SubscriptionInfo | null }) {
  const { t } = useI18n();
  const [interval, setBillingInterval] = useState<Interval>("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paying = subscription?.provider === "mercadopago" && subscription.status === "active";

  const call = async (path: string, body: object) => {
    const session = (await getSupabase()?.auth.getSession())?.data.session;
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ workspaceId, ...body }),
    });
    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok) throw new Error(json.error ?? "error");
    return json;
  };

  const subscribe = async (p: PaidPlan) => {
    setBusy(p);
    setError(null);
    try {
      const { url } = await call("/api/billing/mercadopago/checkout", { plan: p, interval });
      if (url) window.location.assign(url);
    } catch (e) {
      setError((e as Error).message === "not_configured" ? t("billing.notConfigured") : t("billing.error"));
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (!confirm(t("billing.cancelConfirm"))) return;
    setBusy("cancel");
    setError(null);
    try {
      await call("/api/billing/mercadopago/cancel", {});
      location.reload();
    } catch {
      setError(t("billing.error"));
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3" data-testid="billing-card">
      {paying ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted">
            {t("billing.active", { plan: label(plan) })}
            {subscription?.current_period_end ? ` · ${t("billing.next", { date: new Date(subscription.current_period_end).toLocaleDateString() })}` : ""}
          </span>
          <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => void cancel()}>
            {busy === "cancel" ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("billing.cancel")}
          </Button>
        </div>
      ) : null}
      <div className="inline-flex rounded-full border border-border p-0.5 text-sm" role="group" aria-label={t("billing.interval")}>
        {(["month", "year"] as const).map((i) => (
          <button
            key={i}
            type="button"
            aria-pressed={interval === i}
            onClick={() => setBillingInterval(i)}
            className={cn("press rounded-full px-3 py-1", interval === i ? "bg-accent text-white" : "text-muted")}
          >
            {t(i === "month" ? "billing.monthly" : "billing.yearly")}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {(["premium", "pro"] as const).map((p) => (
          <Button key={p} variant={p === "pro" ? "brand" : "secondary"} disabled={busy !== null || (paying && plan === p)} onClick={() => void subscribe(p)}>
            {busy === p ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("billing.subscribe", { plan: label(p), price: fmt(PRICES.UYU[p][interval]), per: t(interval === "month" ? "billing.perMonth" : "billing.perYear") })}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted">{t("billing.hint")}</p>
      {error ? (
        <p className="text-sm text-live" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
