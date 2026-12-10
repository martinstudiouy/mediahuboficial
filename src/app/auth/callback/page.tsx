"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { FullScreenLoader } from "@/components/app-shell/gates";
import { useAuth } from "@/lib/auth/auth-provider";
import { useI18n } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase/client";

/** Retorno de Google: supabase-js canjea el código PKCE de la URL y guarda la sesión. */
function CallbackInner() {
  const { t } = useI18n();
  const { status } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [exchangeFailed, setFailed] = useState(false);
  const failed = exchangeFailed || Boolean(params.get("error"));
  const next = params.get("next") ?? "/app";

  useEffect(() => {
    const code = params.get("code");
    const supabase = getSupabase();
    if (code && supabase && !params.get("error")) {
      void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        // detectSessionInUrl puede haberlo canjeado ya; si hay sesión, seguimos.
        if (error) void supabase.auth.getSession().then(({ data }) => !data.session && setFailed(true));
      });
    }
  }, [params]);

  useEffect(() => {
    if (status === "signed-in") router.replace(next.startsWith("/") ? next : "/app");
  }, [status, next, router]);

  if (failed) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 text-sm">
        <p className="text-live">{t("auth.error")}</p>
        <a className="text-accent underline" href="/login">
          {t("auth.signInGoogle")}
        </a>
      </div>
    );
  }
  return <FullScreenLoader />;
}

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <CallbackInner />
    </Suspense>
  );
}
