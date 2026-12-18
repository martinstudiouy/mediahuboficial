"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { UpgradeNotice } from "@/components/app-shell/upgrade-notice";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n } from "@/lib/i18n";
import { BrandFonts, useBrandKit } from "@/lib/brand/store";
import { LiveProvider } from "@/lib/live/live-provider";
import { RemoteBridge } from "@/components/presenter/remote-bridge";
import { hasFeature, PLANS, type LimitKind } from "@/lib/plans";
import { useWorkspace, WorkspaceProvider } from "@/lib/workspace/workspace-provider";

export function FullScreenLoader() {
  const { t } = useI18n();
  return (
    <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted">
      <Loader2 className="size-4 animate-spin" /> {t("common.loading")}
    </div>
  );
}

function CreateWorkspace() {
  const { t } = useI18n();
  const { create, plan } = useWorkspace();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState<LimitKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex h-dvh items-center justify-center p-6">
      <form
        className="w-full max-w-md space-y-5 rounded-[var(--radius-panel)] border border-border bg-surface p-8 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setBusy(true);
          const result = await create(name.trim());
          setBusy(false);
          if (!result.ok) {
            setLimit(result.limit);
            setError(result.limit ? null : result.message);
          }
        }}
      >
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("ws.welcome")}</h1>
          <p className="mt-2 text-sm text-muted">{t("ws.welcomeBody")}</p>
        </div>
        <div>
          <Label htmlFor="ws-name">{t("ws.name")}</Label>
          <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("ws.namePlaceholder")} autoFocus maxLength={120} />
        </div>
        {limit ? <UpgradeNotice kind={limit} plan={plan} /> : null}
        {error ? <p className="text-sm text-live">{error}</p> : null}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !name.trim()}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {t("ws.create")}
        </Button>
      </form>
    </div>
  );
}

function WorkspaceGate({ children }: { children: ReactNode }) {
  const { ready, current, plan } = useWorkspace();
  const brand = useBrandKit(current?.id);
  if (!ready) return <FullScreenLoader />;
  if (!current) return <CreateWorkspace />;
  return (
    <LiveProvider
      watermark={PLANS[plan].watermark}
      workspaceName={current.name}
      workspaceId={current.id}
      transitionsAdvanced={hasFeature(plan, "transitions_advanced")}
      brand={brand}
    >
      <BrandFonts brand={brand} />
      <RemoteBridge workspaceId={current.id} />
      {children}
    </LiveProvider>
  );
}

/** Protege el área /app: requiere sesión (o modo local) y un espacio de trabajo. */
export function AppGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed-out") router.replace("/login?next=/app");
  }, [status, router]);

  if (status !== "signed-in") return <FullScreenLoader />;
  return (
    <WorkspaceProvider>
      <WorkspaceGate>{children}</WorkspaceGate>
    </WorkspaceProvider>
  );
}
