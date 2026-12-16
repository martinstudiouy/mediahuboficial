"use client";

import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { PLANS, type LimitKind, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** Aviso amable en el punto exacto donde se alcanza un límite del plan. */
export function UpgradeNotice({ kind, plan, className }: { kind: LimitKind; plan: PlanId; className?: string }) {
  const { t } = useI18n();
  const limit =
    kind === "songs" ? PLANS[plan].maxSongs
    : kind === "members" ? PLANS[plan].maxMembers
    : kind === "workspaces" ? PLANS[plan].maxWorkspacesPerOwner
    : kind === "decks" ? PLANS[plan].maxAnnouncementDecks
    : kind === "storage" ? `${Math.round(PLANS[plan].storageMb / 1024) || PLANS[plan].storageMb / 1000} GB`
    : null;
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border border-accent/30 bg-accent/10 p-3 text-sm", className)} role="note">
      <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
      <div className="space-y-1">
        <p>{t(`plan.limit.${kind}`, { limit: limit ?? "" })}</p>
        <p className="text-xs text-muted">{t("plan.upgradeSoon")}</p>
      </div>
    </div>
  );
}
