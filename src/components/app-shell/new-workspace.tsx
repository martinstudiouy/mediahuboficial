"use client";

import { Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n } from "@/lib/i18n";
import { bestPlan, canAdd, type LimitKind, type PlanId } from "@/lib/plans";
import { useWorkspace, workspacePlan } from "@/lib/workspace/workspace-provider";
import { UpgradeNotice } from "./upgrade-notice";

/** Mejor plan entre los espacios que la persona creó: es el que define cuántos más puede crear. */
export function useOwnerPlan(): { plan: PlanId; owned: number } {
  const { user } = useAuth();
  const { workspaces } = useWorkspace();
  const owned = workspaces.filter((w) => w.owner_id === user?.id);
  const plan = bestPlan(...owned.map(workspacePlan));
  return { plan, owned: owned.length };
}

/** Crear otro espacio de trabajo (otra iglesia o sede), con sus datos aparte. */
export function NewWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  const { create } = useWorkspace();
  const { plan, owned } = useOwnerPlan();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState<LimitKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed = canAdd(plan, "workspaces", owned);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setName("");
          setLimit(null);
          setError(null);
        }
      }}
    >
      <DialogContent title={t("ws.newTitle")} description={t("ws.newBody")}>
        <form
          className="space-y-4"
          data-testid="new-workspace"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            if (!allowed) return setLimit("workspaces");
            setBusy(true);
            const result = await create(name.trim());
            setBusy(false);
            if (result.ok) return onOpenChange(false);
            setLimit(result.limit);
            setError(result.limit ? null : result.message);
          }}
        >
          <div>
            <Label htmlFor="new-ws-name">{t("ws.name")}</Label>
            <Input id="new-ws-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("ws.namePlaceholder")} autoFocus maxLength={120} />
          </div>
          {limit || !allowed ? <UpgradeNotice kind="workspaces" plan={plan} /> : null}
          {error ? <p className="text-sm text-live">{error}</p> : null}
          <Button type="submit" variant="primary" className="w-full" disabled={busy || !name.trim() || !allowed}>
            {busy ? <Loader2 className="animate-spin" /> : <Plus className="size-4" />}
            {t("ws.create")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
