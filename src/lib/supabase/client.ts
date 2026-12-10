import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isCloudConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

/**
 * Cliente del navegador. La sesión vive en localStorage para que la app abra sin
 * conexión; el flujo PKCE protege el retorno de Google.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isCloudConfigured || typeof window === "undefined") return null;
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "mediahub-auth",
      },
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return client;
}
