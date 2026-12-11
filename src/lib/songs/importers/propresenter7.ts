/**
 * ProPresenter 7 (.pro): protobuf binario. Se lee sin el esquema oficial, con los
 * números de campo publicados por la comunidad (ProPresenter7-Proto):
 *   Presentation: 3 nombre · 11 arreglos · 12 grupos · 13 cues · 14 CCLI
 *   CueGroup: 1 grupo (2 nombre) · 2 ids de cues      Arrangement: 2 nombre · 3 ids de grupos
 *   CCLI: 1 autor · 3 título · 6 número
 * Si la estructura no coincide, igual se rescatan todos los textos (RTF) en orden.
 */
import type { SectionType, SongSection } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import { rtfToText } from "../import";
import { emptyParsed, type ParsedSong } from "../parse";
import { parseSectionHeader, SECTION_LABELS } from "../sections";
import { all, collectRtf, get, readMessage, str, tryMessage, type PbField } from "./protobuf";
import { rtfStyle } from "./rtf-style";

type Lang = "es" | "en" | "pt";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOf = (f: PbField | undefined) => str(get(tryMessage(f?.bytes) ?? [], 1));

export function isProPresenter7(bytes: Uint8Array): boolean {
  try {
    const m = readMessage(bytes);
    return m.some((f) => f.no === 13 && f.wire === 2) || collectRtf(m).length > 0;
  } catch {
    return false;
  }
}

export function importProPresenter7(bytes: Uint8Array, fileName = "", lang: Lang = "es"): { song: ParsedSong; warnings: string[] } {
  const warnings: string[] = [];
  const doc = readMessage(bytes);
  const name = str(get(doc, 3));
  const ccliMsg = tryMessage(get(doc, 14)?.bytes) ?? [];
  const ccliNum = get(ccliMsg, 6)?.num;

  // Cues: id → textos.
  const cueText = new Map<string, string[]>();
  const rtfs: string[] = [];
  for (const cueF of all(doc, 13)) {
    const cue = tryMessage(cueF.bytes);
    if (!cue) continue;
    const id = uuidOf(get(cue, 1));
    const found = collectRtf(cue);
    rtfs.push(...found);
    const texts = found.map(rtfToText).filter((t) => t.trim());
    if (UUID.test(id)) cueText.set(id, texts);
  }

  const sections: SongSection[] = [];
  const byGroupId = new Map<string, string>();
  for (const cgF of all(doc, 12)) {
    const cg = tryMessage(cgF.bytes);
    if (!cg) continue;
    const group = tryMessage(get(cg, 1)?.bytes) ?? [];
    const gid = uuidOf(get(group, 1));
    const gname = str(get(group, 2));
    const texts = all(cg, 2).flatMap((u) => cueText.get(uuidOf(u)) ?? []);
    if (!texts.length) continue;
    const header = parseSectionHeader(gname);
    const type: SectionType = header?.type ?? "other";
    const s: SongSection = { id: uid(), type, label: gname || SECTION_LABELS[lang][type], text: texts.join("\n\n") };
    sections.push(s);
    if (gid) byGroupId.set(gid, s.id);
  }

  // Sin grupos reconocibles: cada texto es una diapositiva de una sola sección.
  if (sections.length === 0) {
    const texts = (rtfs.length ? rtfs : collectRtf(doc)).map(rtfToText).filter((t) => t.trim());
    if (texts.length === 0) throw new Error("sin texto");
    warnings.push("pp7-nogroups");
    sections.push({ id: uid(), type: "verse", label: SECTION_LABELS[lang].verse, text: texts.join("\n\n") });
  }

  const arrangements = all(doc, 11)
    .map((aF) => tryMessage(aF.bytes))
    .filter((a): a is PbField[] => !!a)
    .map((a) => ({
      id: uid(),
      name: str(get(a, 2)) || (lang === "en" ? "Default" : "Predeterminado"),
      order: all(a, 3).map((u) => byGroupId.get(uuidOf(u))).filter((x): x is string => !!x),
    }))
    .filter((a) => a.order.length);
  if (!arrangements.length) arrangements.push({ id: uid(), name: lang === "en" ? "Default" : "Predeterminado", order: sections.map((s) => s.id) });

  return {
    song: {
      ...emptyParsed(),
      title: str(get(ccliMsg, 3)) || name || fileName.replace(/\.[^.]+$/, ""),
      author: str(get(ccliMsg, 1)) || str(get(ccliMsg, 2)),
      ccli: ccliNum ? String(ccliNum) : "",
      sections,
      arrangements,
      style: rtfs[0] ? rtfStyle(rtfs[0]) : undefined,
    },
    warnings,
  };
}
