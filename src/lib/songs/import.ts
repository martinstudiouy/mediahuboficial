/**
 * Importadores de canciones: texto plano, OpenLyrics (XML), ProPresenter 6 (.pro6 XML)
 * y CCLI SongSelect (.usr y .txt). ProPresenter 7 (.pro binario) se detecta y se explica.
 */
import type { SectionType, SongSection } from "@/lib/db/types";
import { uid } from "@/lib/utils";
import { emptyParsed, parseLyricsText, type ParsedSong } from "./parse";
import { parseSectionHeader, SECTION_LABELS } from "./sections";

type Lang = "es" | "en" | "pt";

export class ImportError extends Error {
  constructor(public readonly code: "unsupported" | "invalid" | "pro7") {
    super(code);
  }
}

export function importPlainText(text: string, fallbackTitle = "", lang: Lang = "es"): ParsedSong {
  const result = emptyParsed();
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  // Si la primera línea es corta, no es encabezado y le sigue una línea en blanco, es el título.
  if (lines.length > 2 && lines[0].trim() && lines[0].length <= 80 && !lines[1].trim() && !parseSectionHeader(lines[0])) {
    result.title = lines[0].trim();
    lines.splice(0, 2);
  } else {
    result.title = fallbackTitle;
  }
  Object.assign(result, parseLyricsText(lines.join("\n"), lang));
  return result;
}

/** Exportación .txt de SongSelect: título, secciones, y pie con "CCLI Song # 12345". */
export function importSongSelectText(text: string, lang: Lang = "es"): ParsedSong {
  const normalized = text.replace(/\r\n?/g, "\n");
  const footerIdx = normalized.search(/^CCLI Song #/m);
  const body = footerIdx >= 0 ? normalized.slice(0, footerIdx) : normalized;
  const footer = footerIdx >= 0 ? normalized.slice(footerIdx) : "";
  const parsed = importPlainText(body, "", lang);
  const ccli = footer.match(/CCLI Song #\s*(\d+)/)?.[1] ?? "";
  const footerLines = footer.split("\n").map((l) => l.trim()).filter(Boolean);
  // La línea siguiente al número suele ser el/los autor(es).
  const author = footerLines[1] && !/^©|copyright|CCLI/i.test(footerLines[1]) ? footerLines[1] : "";
  return { ...parsed, ccli, author: author.replace(/\s*\|\s*/g, ", ") };
}

/** Archivo .usr de SongSelect (formato INI con campos separados por /t y líneas por /n). */
export function importSongSelectUsr(text: string, lang: Lang = "es"): ParsedSong {
  const fields = new Map<string, string>();
  let ccliFromHeader = "";
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const header = line.match(/^\[S A?(\d+)\]/);
    if (header) ccliFromHeader = header[1];
    const kv = line.match(/^([A-Za-z]+)=(.*)$/);
    if (kv) fields.set(kv[1].toLowerCase(), kv[2]);
  }
  const words = (fields.get("words") ?? "").split("/t");
  const names = (fields.get("fields") ?? "").split("/t");
  if (!fields.get("title") && words.every((w) => !w)) throw new ImportError("invalid");

  const sections: SongSection[] = [];
  names.forEach((name, i) => {
    const textBlock = (words[i] ?? "").split("/n").map((l) => l.trim()).join("\n").trim();
    if (!textBlock) return;
    const header = parseSectionHeader(name);
    const type: SectionType = header?.type ?? "other";
    sections.push({ id: uid(), type, label: name || SECTION_LABELS[lang][type], text: textBlock });
  });

  return {
    ...emptyParsed(),
    title: fields.get("title") ?? "",
    author: (fields.get("author") ?? "").split("|").map((a) => a.trim()).filter(Boolean).join(", "),
    ccli: fields.get("ccli") ?? ccliFromHeader,
    key: fields.get("keys") ?? "",
    tags: (fields.get("themes") ?? "").split("/t").map((t) => t.trim()).filter(Boolean),
    sections,
    arrangements: sections.length
      ? [{ id: uid(), name: lang === "en" ? "Default" : "Predeterminado", order: sections.map((s) => s.id) }]
      : [],
  };
}

function textOf(el: Element | null | undefined): string {
  return el?.textContent?.trim() ?? "";
}

/** OpenLyrics 0.8/0.9 (estándar abierto usado por OpenLP, FreeShow, etc.). */
export function importOpenLyrics(xml: string, lang: Lang = "es"): ParsedSong {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) throw new ImportError("invalid");
  const root = doc.documentElement;
  if (root.localName !== "song") throw new ImportError("invalid");

  const byTag = (tag: string) => Array.from(root.getElementsByTagNameNS("*", tag));
  const title = textOf(byTag("title")[0]);
  const authors = byTag("author").map((a) => textOf(a)).filter(Boolean);
  const verseOrder = textOf(byTag("verseOrder")[0]).split(/\s+/).filter(Boolean);
  const tempo = textOf(byTag("tempo")[0]);

  const sections: SongSection[] = [];
  const byName = new Map<string, string>();
  for (const verse of byTag("verse")) {
    const name = verse.getAttribute("name") ?? "";
    if (byName.has(name)) continue; // otras traducciones de la misma estrofa
    const lines: string[] = [];
    for (const linesEl of Array.from(verse.getElementsByTagNameNS("*", "lines"))) {
      if (lines.length) lines.push("");
      let current = "";
      linesEl.childNodes.forEach((node) => {
        if (node.nodeType === 1 && (node as Element).localName === "br") {
          lines.push(current.trim());
          current = "";
        } else if (node.nodeType === 1 && (node as Element).localName === "comment") {
          // se ignoran comentarios
        } else {
          current += node.textContent ?? "";
        }
      });
      if (current.trim()) lines.push(current.trim());
    }
    const code = name.match(/^([a-z]+)(\d*)/i);
    const map: Record<string, SectionType> = { v: "verse", c: "chorus", b: "bridge", p: "prechorus", i: "intro", e: "outro", o: "other" };
    const type = map[code?.[1]?.toLowerCase() ?? "o"] ?? "other";
    const num = code?.[2] ? Number(code[2]) : null;
    const section: SongSection = {
      id: uid(),
      type,
      label: num ? `${SECTION_LABELS[lang][type]} ${num}` : SECTION_LABELS[lang][type],
      text: lines.join("\n").trim(),
    };
    sections.push(section);
    byName.set(name, section.id);
  }

  const order = verseOrder.length
    ? verseOrder.map((n) => byName.get(n)).filter((id): id is string => Boolean(id))
    : sections.map((s) => s.id);

  return {
    ...emptyParsed(),
    title,
    author: authors.join(", "),
    key: textOf(byTag("key")[0]),
    bpm: /^\d+$/.test(tempo) ? Number(tempo) : null,
    ccli: textOf(byTag("ccliNo")[0]),
    tags: byTag("theme").map((t) => textOf(t)).filter(Boolean),
    sections,
    arrangements: sections.length ? [{ id: uid(), name: lang === "en" ? "Default" : "Predeterminado", order }] : [],
  };
}

function decodeBase64(value: string): string {
  try {
    const bin = atob(value);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return "";
  }
}

/** Texto plano a partir de RTF simple (ProPresenter guarda los textos en RTF). */
export function rtfToText(rtf: string): string {
  let text = rtf
    .replace(/\\u(-?\d+)\??/g, (_, n: string) => String.fromCharCode(Number(n) < 0 ? Number(n) + 65536 : Number(n)))
    .replace(/\\'([0-9a-f]{2})/gi, (_, h: string) => new TextDecoder("windows-1252").decode(new Uint8Array([parseInt(h, 16)])))
    .replace(/\\(par|line)\b ?/g, "\n")
    // Salto de línea de Cocoa RTF (ProPresenter 7): barra invertida + fin de línea.
    .replace(/\\\r?\n/g, "\n");
  // Quita grupos de tablas de fuentes y colores.
  text = text.replace(/\{\\(fonttbl|colortbl|\*\\expandedcolortbl|stylesheet)[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, "");
  text = text.replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "");
  return text.split("\n").map((l) => l.trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** ProPresenter 6 (.pro6, XML). */
export function importProPresenter6(xml: string, lang: Lang = "es"): ParsedSong {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) throw new ImportError("invalid");
  const root = doc.documentElement;
  if (root.tagName !== "RVPresentationDocument") throw new ImportError("invalid");

  const sections: SongSection[] = [];
  for (const group of Array.from(root.getElementsByTagName("RVSlideGrouping"))) {
    const name = group.getAttribute("name") ?? "";
    const slideTexts: string[] = [];
    for (const element of Array.from(group.getElementsByTagName("RVTextElement"))) {
      const plain = element.getAttribute("PlainText");
      let text = plain ? decodeBase64(plain) : "";
      if (!text) {
        const rtfNode = Array.from(element.getElementsByTagName("NSString")).find((n) => n.getAttribute("rvXMLIvarName") === "RTFData");
        const rtf = rtfNode ? decodeBase64(rtfNode.textContent ?? "") : decodeBase64(element.getAttribute("RTFData") ?? "");
        text = rtf ? rtfToText(rtf) : "";
      }
      if (text.trim()) slideTexts.push(text.trim());
    }
    if (slideTexts.length === 0) continue;
    const header = parseSectionHeader(name);
    const type: SectionType = header?.type ?? "other";
    sections.push({ id: uid(), type, label: name || SECTION_LABELS[lang][type], text: slideTexts.join("\n\n") });
  }

  return {
    ...emptyParsed(),
    title: root.getAttribute("CCLISongTitle") || root.getAttribute("CCLIDisplay") || "",
    author: root.getAttribute("CCLIAuthor") ?? "",
    ccli: root.getAttribute("CCLILicenseNumber") || root.getAttribute("CCLISongNumber") || "",
    sections,
    arrangements: sections.length ? [{ id: uid(), name: lang === "en" ? "Default" : "Predeterminado", order: sections.map((s) => s.id) }] : [],
  };
}

/** Elige el importador según extensión y contenido. */
export function importSongFile(fileName: string, content: string, lang: Lang = "es"): ParsedSong {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const base = fileName.replace(/\.[^.]+$/, "");
  const trimmed = content.trimStart();

  if (ext === "usr" || /^\[File\]/m.test(content)) return importSongSelectUsr(content, lang);
  if (trimmed.startsWith("<")) {
    if (/<RVPresentationDocument/.test(content)) return importProPresenter6(content, lang);
    if (/<song[\s>]/.test(content)) return importOpenLyrics(content, lang);
    throw new ImportError("unsupported");
  }
  if (ext === "pro") {
    // ProPresenter 7 usa protobuf binario.
    throw new ImportError("pro7");
  }
  if (/CCLI Song #/.test(content)) return importSongSelectText(content, lang);
  if (ext === "txt" || ext === "" || ext === "text") {
    const parsed = importPlainText(content, base, lang);
    return parsed;
  }
  throw new ImportError("unsupported");
}

/** ¿Parece binario? (para avisar en .pro de ProPresenter 7). */
export function looksBinary(content: string): boolean {
  const sample = content.slice(0, 1000);
  let control = 0;
  for (let i = 0; i < sample.length; i++) {
    const c = sample.charCodeAt(i);
    if (c === 0 || (c < 9 && c !== 0)) control++;
  }
  return control > 5;
}
