/**
 * Importación por lotes: detecta el formato de cada archivo (también dentro de
 * paquetes .zip, .proBundle, .pro6plx, .proplaylist y .ewsx), devuelve las
 * canciones para previsualizar y un informe de errores por archivo.
 */
import { unzipSync } from "fflate";
import { ImportError, importOpenLyrics, importPlainText, importProPresenter6, importSongSelectText, importSongSelectUsr, rtfToText } from "../import";
import type { ParsedSong } from "../parse";
import { importEasyWorshipDbs, isSqlite } from "./easyworship";
import { importProPresenter7, isProPresenter7 } from "./propresenter7";
import {
  importChordPro,
  importFreeShow,
  importHolyricsJson,
  importHolyricsText,
  importOpenSong,
  importRwText,
  looksChordPro,
  looksFreeShow,
  looksHolyrics,
  looksHolyricsText,
  looksOpenSong,
} from "./text-formats";

type Lang = "es" | "en" | "pt";

export type ImportFormat =
  | "propresenter7"
  | "propresenter6"
  | "freeshow"
  | "holyrics"
  | "easyworship"
  | "openlyrics"
  | "opensong"
  | "chordpro"
  | "songselect"
  | "rw"
  | "rtf"
  | "text";

export interface ImportEntry {
  /** Archivo (o "paquete › archivo" si vino dentro de un zip). */
  file: string;
  format?: ImportFormat;
  songs: ParsedSong[];
  warnings: string[];
  /** Código de error: unsupported, invalid, empty, ew-nosongs, ew-pair, zip. */
  error?: string;
}

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

const isZip = (b: Uint8Array) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const ext = (n: string) => n.toLowerCase().split(".").pop() ?? "";
const base = (n: string) => n.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "");
const SKIP = /(^__MACOSX\/|\/\.|^\.|\.(jpe?g|png|gif|heic|webp|mov|mp4|m4v|mp3|wav|aac|ttf|otf|woff2?|plist)$)/i;

export function decodeText(bytes: Uint8Array): string {
  // UTF-16 (habitual en archivos guardados con programas de Windows), con o sin BOM.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.length > 4 && bytes[0] === 0x3c && bytes[1] === 0) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes.length > 4 && bytes[0] === 0 && bytes[1] === 0x3c) return new TextDecoder("utf-16be").decode(bytes);
  const text = new TextDecoder("utf-8").decode(bytes);
  // Muchos exportadores viejos usan Windows-1252: si hay caracteres de reemplazo, se reintenta.
  if (text.includes("�")) return new TextDecoder("windows-1252").decode(bytes);
  return text.replace(/^﻿/, "");
}

function looksBinary(b: Uint8Array): boolean {
  let control = 0;
  const n = Math.min(b.length, 1000);
  for (let i = 0; i < n; i++) if (b[i] === 0 || (b[i] < 9 && b[i] !== 0)) control++;
  return control > 5;
}

function textEntry(name: string, text: string, lang: Lang): ImportEntry {
  const e = ext(name);
  const t = text.trimStart();
  const one = (format: ImportFormat, song: ParsedSong): ImportEntry => ({ file: name, format, songs: [withTitle(song, name)], warnings: [] });

  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      const json: unknown = JSON.parse(t);
      if (looksFreeShow(json)) return { file: name, format: "freeshow", songs: importFreeShow(json, lang).map((s) => withTitle(s, name)), warnings: [] };
      if (looksHolyrics(json)) return { file: name, format: "holyrics", songs: importHolyricsJson(json, lang).map((s) => withTitle(s, name)), warnings: [] };
      if (e === "show" || e === "project") return { file: name, format: "freeshow", songs: importFreeShow(json, lang), warnings: [] };
      return { file: name, songs: [], warnings: [], error: "unsupported" };
    } catch {
      if (e === "json" || e === "show" || e === "project") return { file: name, songs: [], warnings: [], error: "invalid" };
    }
  }
  if (t.startsWith("{\\rtf")) return one("rtf", importPlainText(rtfToText(t), base(name), lang));
  if (t.startsWith("<")) {
    if (/<RVPresentationDocument/.test(t)) return one("propresenter6", importProPresenter6(t, lang));
    if (/openlyrics/i.test(t.slice(0, 600)) || /<song[^>]*xmlns/.test(t)) return one("openlyrics", importOpenLyrics(t, lang));
    if (looksOpenSong(t)) return one("opensong", importOpenSong(t, lang));
    if (/<song[\s>]/.test(t)) return one("openlyrics", importOpenLyrics(t, lang));
    return { file: name, songs: [], warnings: [], error: "unsupported" };
  }
  if (e === "usr" || /^\[File\]/m.test(text)) return one("songselect", importSongSelectUsr(text, lang));
  if (/CCLI Song #/.test(text)) return one("songselect", importSongSelectText(text, lang));
  if (["cho", "chordpro", "chopro", "crd", "pro"].includes(e) || looksChordPro(text)) return one("chordpro", importChordPro(text, lang));
  if (looksHolyricsText(text)) return one("holyrics", importHolyricsText(text, lang));
  if (/^(m[úu]sica|nome)\s*:/im.test(text.slice(0, 200))) return one("rw", importRwText(text, lang));
  return one("text", importPlainText(text, base(name), lang));
}

function withTitle(s: ParsedSong, name: string): ParsedSong {
  return s.title ? s : { ...s, title: base(name) };
}

async function fileEntries(f: InputFile, lang: Lang, sqlite: InputFile[], depth = 0): Promise<ImportEntry[]> {
  const e = ext(f.name);
  try {
    if (isZip(f.bytes)) {
      if (depth > 2) return [{ file: f.name, songs: [], warnings: [], error: "zip" }];
      const files = unzipSync(f.bytes);
      const out: ImportEntry[] = [];
      const innerDbs: InputFile[] = [];
      for (const [path, bytes] of Object.entries(files)) {
        if (path.endsWith("/") || SKIP.test(path) || bytes.length === 0) continue;
        const inner = await fileEntries({ name: `${f.name} › ${path}`, bytes }, lang, innerDbs, depth + 1);
        out.push(...inner);
      }
      if (innerDbs.length) out.push(...(await sqliteEntries(innerDbs, lang)));
      if (!out.length) return [{ file: f.name, songs: [], warnings: [], error: "empty" }];
      // Lo que no es letra dentro de un paquete (playlists, ajustes) no es un error.
      return out.filter((x) => !x.error || x.error === "invalid");
    }
    if (isSqlite(f.bytes)) {
      sqlite.push(f);
      return [];
    }
    if (looksBinary(f.bytes)) {
      if ((e === "pro" || e === "proplaylist" || isProPresenter7(f.bytes)) && isProPresenter7(f.bytes)) {
        const { song, warnings } = importProPresenter7(f.bytes, base(f.name), lang);
        return [{ file: f.name, format: "propresenter7", songs: [song], warnings }];
      }
      return [{ file: f.name, songs: [], warnings: [], error: "unsupported" }];
    }
    const entry = textEntry(f.name, decodeText(f.bytes), lang);
    if (!entry.error && entry.songs.every((s) => s.sections.length === 0)) return [{ ...entry, songs: [], error: "empty" }];
    return [entry];
  } catch (err) {
    const code = err instanceof ImportError ? err.code : err instanceof Error && /^ew-/.test(err.message) ? err.message : "invalid";
    return [{ file: f.name, songs: [], warnings: [], error: code === "pro7" ? "invalid" : code }];
  }
}

let sqlLocate: ((f: string) => string) | undefined;

async function sqliteEntries(dbs: InputFile[], lang: Lang): Promise<ImportEntry[]> {
  const name = dbs.map((d) => d.name).join(" + ");
  try {
    const songs = await importEasyWorshipDbs(
      dbs.map((d) => d.bytes),
      lang,
      sqlLocate,
    );
    const warnings = dbs.length === 1 && /songs\.db$/i.test(dbs[0].name) ? ["ew-pair"] : [];
    return [{ file: name, format: "easyworship", songs, warnings, error: songs.length ? undefined : "empty" }];
  } catch (err) {
    return [{ file: name, songs: [], warnings: [], error: err instanceof Error && /^ew-/.test(err.message) ? err.message : "invalid" }];
  }
}

export async function importFiles(files: InputFile[], lang: Lang = "es", opts: { sqlLocate?: (f: string) => string } = {}): Promise<ImportEntry[]> {
  sqlLocate = opts.sqlLocate;
  const out: ImportEntry[] = [];
  const dbs: InputFile[] = [];
  for (const f of files) out.push(...(await fileEntries(f, lang, dbs)));
  if (dbs.length) out.push(...(await sqliteEntries(dbs, lang)));
  return out;
}

export const ACCEPT = ".txt,.text,.xml,text/xml,application/xml,.pro,.pro6,.pro6plx,.proBundle,.probundle,.proplaylist,.usr,.json,.show,.project,.db,.ewsx,.zip,.cho,.chordpro,.chopro,.crd,.rtf,.sng,.xmlsong";
