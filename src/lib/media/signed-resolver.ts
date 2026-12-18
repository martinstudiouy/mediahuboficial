"use client";

/**
 * Archivos del espacio para un equipo con sesión que no tiene la biblioteca descargada
 * (el control remoto en el celular): URLs firmadas de Storage, pedidas una vez y guardadas.
 */
import { getSupabase } from "@/lib/supabase/client";
import type { MediaResolver } from "./store";

const HOUR = 60 * 60;

export function createSignedResolver(workspaceId: string): MediaResolver | null {
  const supabase = getSupabase();
  if (!supabase) return null;
  const urls = new Map<string, string | null>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  const sign = async (key: string, id: string, which: "blob" | "thumb") => {
    const storage = supabase.storage.from("media");
    const first = await storage.createSignedUrl(which === "thumb" ? `${workspaceId}/${id}.thumb.jpg` : `${workspaceId}/${id}`, HOUR);
    // Sin miniatura: se usa el archivo completo.
    const result = first.data ?? (which === "thumb" ? (await storage.createSignedUrl(`${workspaceId}/${id}`, HOUR)).data : null);
    urls.set(key, result?.signedUrl ?? null);
    notify();
  };

  return {
    get: (id, which) => {
      const key = `${id}:${which}`;
      if (!urls.has(key)) {
        urls.set(key, null);
        queueMicrotask(() => void sign(key, id, which));
      }
      return urls.get(key) ?? null;
    },
    subscribe: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
