"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabase, isCloudConfigured } from "@/lib/supabase/client";

export interface AppUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export type AuthMode = "cloud" | "local";

interface AuthValue {
  status: "loading" | "signed-in" | "signed-out";
  mode: AuthMode;
  user: AppUser | null;
  signInWithGoogle: (next?: string) => Promise<void>;
  startLocal: () => void;
  signOut: () => Promise<void>;
}

const LOCAL_FLAG = "mediahub-local-user";
const LOCAL_USER: AppUser = { id: "local-user", email: "", name: "Este equipo", avatarUrl: null };

const AuthContext = createContext<AuthValue | null>(null);

function toUser(session: Session | null): AppUser | null {
  const u = session?.user;
  if (!u) return null;
  const meta = u.user_metadata as Record<string, string | undefined>;
  return {
    id: u.id,
    email: u.email ?? "",
    name: meta.full_name ?? meta.name ?? u.email ?? "",
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const mode: AuthMode = isCloudConfigured ? "cloud" : "local";
  const [status, setStatus] = useState<AuthValue["status"]>("loading");
  const [user, setUser] = useState<AppUser | null>(null);

  useEffect(() => {
    if (mode === "local") {
      const started = localStorage.getItem(LOCAL_FLAG) === "1";
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hidrata desde almacenamiento del navegador al montar
      setUser(started ? LOCAL_USER : null);
      setStatus(started ? "signed-in" : "signed-out");
      return;
    }
    const supabase = getSupabase()!;
    // getSession lee localStorage: funciona sin conexión.
    void supabase.auth.getSession().then(({ data }) => {
      const u = toUser(data.session);
      setUser(u);
      setStatus(u ? "signed-in" : "signed-out");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = toUser(session);
      setUser(u);
      setStatus(u ? "signed-in" : "signed-out");
    });
    return () => sub.subscription.unsubscribe();
  }, [mode]);

  const signInWithGoogle = useCallback(async (next = "/app") => {
    const supabase = getSupabase();
    if (!supabase) return;
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) throw error;
  }, []);

  const startLocal = useCallback(() => {
    localStorage.setItem(LOCAL_FLAG, "1");
    setUser(LOCAL_USER);
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    if (mode === "local") {
      localStorage.removeItem(LOCAL_FLAG);
    } else {
      await getSupabase()?.auth.signOut();
    }
    setUser(null);
    setStatus("signed-out");
  }, [mode]);

  const value = useMemo(
    () => ({ status, mode, user, signInWithGoogle, startLocal, signOut }),
    [status, mode, user, signInWithGoogle, startLocal, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fuera de AuthProvider");
  return ctx;
}
