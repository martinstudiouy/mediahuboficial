"use client";

import { Check, Loader2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-provider";
import { setMeta } from "@/lib/db/database";
import { useI18n } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase/client";

function InviteInner() {
  const { t } = useI18n();
  const { status } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [result, setState] = useState<"working" | "done" | "invalid" | "mismatch">("working");
  const state = !token || !getSupabase() ? "invalid" : result;

  useEffect(() => {
    if (status === "signed-out") router.replace(`/login?next=${encodeURIComponent(`/invite?token=${token}`)}`);
  }, [status, token, router]);

  useEffect(() => {
    if (status !== "signed-in") return;
    const supabase = getSupabase();
    if (!supabase || !token) return;
    void supabase.rpc("accept_invitation", { p_token: token }).then(async ({ data, error }) => {
      if (error) {
        setState(error.message.includes("MISMATCH") ? "mismatch" : "invalid");
        return;
      }
      await setMeta("current-workspace", data as string);
      setState("done");
    });
  }, [status, token]);

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 rounded-[var(--radius-panel)] border border-border bg-surface p-8 text-center">
        <h1 className="text-lg font-semibold">{t("invite.title")}</h1>
        {state === "working" ? (
          <p className="flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" /> {t("invite.accepting")}
          </p>
        ) : state === "done" ? (
          <>
            <p className="flex items-center justify-center gap-2 text-sm text-ok">
              <Check className="size-4" /> {t("invite.accepted")}
            </p>
            <Button asChild variant="primary">
              <Link href="/app">{t("landing.cta")}</Link>
            </Button>
          </>
        ) : (
          <p className="flex items-center justify-center gap-2 text-sm text-live">
            <TriangleAlert className="size-4" /> {t(state === "mismatch" ? "invite.mismatch" : "invite.invalid")}
          </p>
        )}
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense>
      <InviteInner />
    </Suspense>
  );
}
