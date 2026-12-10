"use client";

import { useCallback, useEffect, useRef } from "react";
import { setSyncSnapshot } from "@/lib/sync/status";
import { patchRecord } from "./repo";
import type { SyncRecord, SyncTable } from "./types";

export const AUTOSAVE_DEBOUNCE_MS = 500;

/**
 * Autoguardado: acumula cambios y los escribe en IndexedDB 500 ms después de la última
 * tecla. Al desmontar o cambiar de registro, guarda lo pendiente de inmediato.
 */
export function useAutosave<T extends SyncRecord>(table: SyncTable, id: string | null | undefined) {
  const pending = useRef<Partial<T>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(id);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    pending.current = {};
    if (idRef.current && Object.keys(patch).length > 0) await patchRecord<T>(table, idRef.current, patch);
  }, [table]);

  useEffect(() => {
    // Cambió el registro: guarda lo del anterior.
    void flush();
    idRef.current = id;
  }, [id, flush]);

  useEffect(() => () => void flush(), [flush]);

  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [flush]);

  return useCallback(
    (patch: Partial<T>) => {
      pending.current = { ...pending.current, ...patch };
      setSyncSnapshot({ save: "saving" });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), AUTOSAVE_DEBOUNCE_MS);
    },
    [flush],
  );
}
