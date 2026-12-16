"use client";

import { Crown } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { hasFeature, PLAN_RANK, requiredPlan, type Feature, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/workspace-provider";

/**
 * Coronita de plan, al estilo Canva: marca lo que pide Premium (violeta) o Pro (naranja).
 * Se dibuja solo si el plan actual no lo incluye, así que desaparece al instante al mejorar el plan.
 */
export function CrownBadge({ tier, className, size = "sm" }: { tier: Exclude<PlanId, "free">; className?: string; size?: "xs" | "sm" }) {
  const { t } = useI18n();
  const label = t(tier === "pro" ? "plan.badge.pro" : "plan.badge.premium");
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-crown={tier}
      className={cn(
        "plan-crown inline-flex shrink-0 items-center justify-center rounded-full text-white shadow-[0_0_0_1.5px_rgba(11,10,16,0.85)]",
        tier === "pro" ? "bg-[linear-gradient(135deg,#FF7A59,#FF4D8D)]" : "bg-[linear-gradient(135deg,#6E4BFF,#A996FF)]",
        size === "xs" ? "size-3.5 [&_svg]:size-2" : "size-[18px] [&_svg]:size-[11px]",
        className,
      )}
    >
      <Crown strokeWidth={2.5} fill="currentColor" />
    </span>
  );
}

/** Coronita para una función: no se muestra si el espacio ya la tiene. */
export function FeatureCrown({ feature, className, size }: { feature: Feature; className?: string; size?: "xs" | "sm" }) {
  const { plan } = useWorkspace();
  if (hasFeature(plan, feature)) return null;
  const need = requiredPlan(feature);
  if (!need || need === "free") return null;
  return <CrownBadge tier={need} className={className} size={size} />;
}

/** Coronita para un límite alcanzado (canciones, espacios, rotaciones…): siempre pide el plan siguiente. */
export function LimitCrown({ plan, className, size }: { plan: PlanId; className?: string; size?: "xs" | "sm" }) {
  if (PLAN_RANK[plan] >= 2) return null;
  return <CrownBadge tier={plan === "free" ? "premium" : "pro"} className={className} size={size} />;
}

/** Ventana que explica qué plan hace falta, con acceso directo a la suscripción. */
export function UpsellDialog({ tier, open, onOpenChange }: { tier: Exclude<PlanId, "free"> | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const name = tier === "pro" ? "Pro" : "Premium";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t("plan.upsellTitle", { plan: name })} description={t("plan.upsellBody", { plan: name })}>
        <div className="flex items-center justify-end gap-2" data-testid="upsell">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onOpenChange(false);
              router.push("/app/ajustes");
            }}
          >
            {tier ? <CrownBadge tier={tier} size="xs" /> : null} {t("plan.seePlans")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
