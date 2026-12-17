"use client";

/** Plantillas de diseño y tercios inferiores guardados por la iglesia (se sincronizan con la nube). */
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db/database";
import { emitWrite } from "@/lib/db/repo";
import type { DesignTemplateRecord } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import type { DesignTemplateData } from "./types";

export function useTemplates(workspaceId: string | undefined, kind: DesignTemplateRecord["kind"]): DesignTemplateRecord[] | undefined {
  return useLiveQuery(
    async () =>
      workspaceId
        ? (await getDB().templates.where("workspace_id").equals(workspaceId).filter((r) => !r.deleted_at && r.kind === kind).toArray()).sort((a, b) =>
            a.name.localeCompare(b.name),
          )
        : [],
    [workspaceId, kind],
  );
}

export async function saveTemplate(
  workspaceId: string,
  kind: DesignTemplateRecord["kind"],
  name: string,
  data: DesignTemplateData,
  id?: string,
): Promise<DesignTemplateRecord> {
  const db = getDB();
  const now = new Date().toISOString();
  const existing = id ? await db.templates.get(id) : undefined;
  const record: DesignTemplateRecord = {
    id: existing?.id ?? uid(),
    workspace_id: workspaceId,
    name: name.trim().slice(0, 120) || "Plantilla",
    kind,
    data: JSON.parse(JSON.stringify(data)) as DesignTemplateData,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    deleted_at: null,
    _dirty: 1,
  };
  await db.templates.put(record);
  emitWrite();
  return record;
}

export async function deleteTemplate(id: string): Promise<void> {
  const now = new Date().toISOString();
  await getDB().templates.update(id, { deleted_at: now, updated_at: now, _dirty: 1 });
  emitWrite();
}
