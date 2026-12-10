"use client";

import { Loader2, WifiOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LogoMark, WordmarkText } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/lib/use-online";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}

function LoginInner() {
  const { t } = useI18n();
  const { status, mode, signInWithGoogle, startLocal } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/app";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const online = useOnline();

  useEffect(() => {
    if (status === "signed-in") router.replace(next.startsWith("/") ? next : "/app");
  }, [status, next, router]);

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden p-6">
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between border-b border-border px-4 py-2">
          <WordmarkText className="text-[11px]" />
          <span className="flex items-center gap-1.5 text-[12px] text-muted">
            <span className="size-1.5 rounded-full bg-accent" /> listo
          </span>
        </div>
        <div className="space-y-6 p-8">
        <div className="space-y-3">
          <LogoMark className="size-9" />
          <h1 className="font-display text-3xl leading-none">{t("auth.title")}</h1>
          <p className="text-sm text-muted">{t("auth.subtitle")}</p>
        </div>

        {mode === "cloud" ? (
          <>
            {!online ? (
              <p className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm text-warn">
                <WifiOff className="mt-0.5 size-4 shrink-0" /> {t("auth.offlineNoSession")}
              </p>
            ) : null}
            <Button
              size="lg"
              className="w-full border border-border bg-fg text-bg hover:opacity-90"
              disabled={busy || !online}
              onClick={async () => {
                setBusy(true);
                setError(false);
                try {
                  await signInWithGoogle(next);
                } catch {
                  setError(true);
                  setBusy(false);
                }
              }}
            >
              {busy ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
              {t("auth.signInGoogle")}
            </Button>
          </>
        ) : (
          <>
            <p className="rounded-lg border border-border bg-surface-2 p-3 text-sm text-muted">{t("auth.localMode")}</p>
            <Button size="lg" variant="primary" className="w-full" onClick={startLocal}>
              {t("auth.continueLocal")}
            </Button>
          </>
        )}
        {error ? <p className="text-center text-sm text-live">{t("auth.error")}</p> : null}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
