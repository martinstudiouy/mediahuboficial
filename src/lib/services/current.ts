"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback } from "react";
import { getDB, setMeta } from "@/lib/db/database";
import { newService, insertRecord, patchRecord } from "@/lib/db/repo";
import type { Service, ServiceItem } from "@/lib/db/types";

/** Servicio activo del operador (por espacio, guardado en este equipo). */
export function useCurrentService(workspaceId: string | undefined) {
  const key = `current-service:${workspaceId ?? "none"}`;
  // undefined = todavía cargando; null = no hay servicio elegido o ya no existe.
  const storedId = useLiveQuery(async () => ((await getDB().meta.get(key))?.value as string | undefined) ?? null, [key]);
  const record = useLiveQuery(async () => (storedId ? ((await getDB().services.get(storedId)) ?? null) : null), [storedId]);
  const currentId = storedId ?? undefined;
  const service = record ?? undefined;
  const ready = storedId !== undefined && record !== undefined && (record === null || record.id === storedId);

  const setCurrent = useCallback((id: string) => void setMeta(key, id), [key]);

  /** Agrega un ítem al servicio activo (al final o en `index`); si no hay servicio, crea uno para hoy. */
  const addItem = useCallback(
    async (item: ServiceItem, defaultTitle: string, index?: number): Promise<Service> => {
      if (!workspaceId) throw new Error("Sin espacio");
      let target = service && !service.deleted_at ? service : undefined;
      // Puede que el servicio activo todavía no haya cargado en pantalla: se lee de la base.
      if (!target) {
        const id = (await getDB().meta.get(key))?.value as string | undefined;
        const stored = id ? await getDB().services.get(id) : undefined;
        if (stored && !stored.deleted_at) target = stored;
        // Sin servicio elegido: el más reciente (igual que la cabina), así no se duplica.
        if (!target && !id) {
          const rows = await getDB().services.where("workspace_id").equals(workspaceId).toArray();
          target = rows.filter((s) => !s.deleted_at).sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""))[0];
          if (target) await setMeta(key, target.id);
        }
      }
      if (!target) {
        const start = new Date();
        start.setMinutes(0, 0, 0);
        target = newService(workspaceId, { title: defaultTitle, starts_at: start.toISOString(), items: [] });
        await insertRecord("services", target);
        await setMeta(key, target.id);
      }
      const fresh = (await getDB().services.get(target.id)) ?? target;
      const at = index === undefined ? fresh.items.length : Math.max(0, Math.min(index, fresh.items.length));
      await patchRecord<Service>("services", target.id, { items: [...fresh.items.slice(0, at), item, ...fresh.items.slice(at)] });
      return fresh;
    },
    [service, workspaceId, key],
  );

  /** Cambia un ítem del servicio activo leyendo la versión guardada (no pisa otros cambios). */
  const updateItem = useCallback(
    async (itemId: string, change: (item: ServiceItem) => ServiceItem): Promise<void> => {
      if (!service) return;
      const fresh = (await getDB().services.get(service.id)) ?? service;
      await patchRecord<Service>("services", service.id, { items: fresh.items.map((i) => (i.id === itemId ? change(i) : i)) });
    },
    [service],
  );

  return { updateItem, currentId, ready, service: service && !service.deleted_at ? service : undefined, setCurrent, addItem };
}
