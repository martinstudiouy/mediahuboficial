"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4", className)}>
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
      <path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" />
      <path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z" />
    </svg>
  );
}

const LOCAL_FLAG = "mediahub-local-user";
const SESSION_KEY = "mediahub-auth";
const cloud = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

function hasSession(): boolean {
  try {
    if (cloud) return (localStorage.getItem(SESSION_KEY) ?? "").includes("access_token");
    return localStorage.getItem(LOCAL_FLAG) === "1";
  } catch {
    return false;
  }
}

/** La portada no carga el proveedor de sesión: lee si hay una sesión guardada en este equipo. */
function useHasSession(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      return () => window.removeEventListener("storage", onChange);
    },
    hasSession,
    () => false,
  );
}

/**
 * Botón principal de la portada. Con la nube configurada abre directamente el
 * inicio de sesión de Google (el cliente de Supabase se carga recién al tocarlo);
 * en modo local lleva a /login; si ya hay sesión, se convierte en "Abrir Mediahub".
 */
export function GoogleCta({
  label = "Empezar gratis con Google",
  next = "/app",
  className,
  variant = "brand",
  size = "lg",
  showIcon = true,
}: {
  label?: string;
  next?: string;
  className?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  showIcon?: boolean;
}) {
  const signedIn = useHasSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (signedIn) {
    return (
      <Button asChild variant={variant} size={size} className={className}>
        <Link href={next}>
          Abrir Mediahub <ArrowRight />
        </Link>
      </Button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={busy}
      onClick={async () => {
        if (!cloud) {
          router.push(`/login?next=${encodeURIComponent(next)}`);
          return;
        }
        setBusy(true);
        try {
          const { getSupabase } = await import("@/lib/supabase/client");
          const supabase = getSupabase();
          if (!supabase) throw new Error("no-cloud");
          const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
          const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
          if (error) throw error;
        } catch {
          setBusy(false);
          router.push(`/login?next=${encodeURIComponent(next)}`);
        }
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : showIcon ? <span className="flex size-6 items-center justify-center rounded-full bg-white"><GoogleIcon /></span> : null}
      {label}
    </Button>
  );
}
