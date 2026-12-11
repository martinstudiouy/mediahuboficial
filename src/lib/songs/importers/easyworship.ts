/**
 * EasyWorship: bases SQLite (Songs.db + SongWords.db de EasyWorship 6.1/7, y el
 * archivo main.db dentro de un programa .ewsx). Se lee con sql.js (SQLite en
 * WebAssembly), que se descarga solo al importar algo de EasyWorship.
 * Las columnas se buscan por nombre, así sirven las variantes de cada versión.
 */
import type { Database, SqlJsStatic } from "sql.js";
import { rtfToText } from "../import";
import { emptyParsed, parseLyricsText, type ParsedSong } from "../parse";
import { rtfStyle } from "./rtf-style";

type Lang = "es" | "en" | "pt";

let sql: Promise<SqlJsStatic> | null = null;
export function loadSqlJs(locate?: (file: string) => string): Promise<SqlJsStatic> {
  sql ??= import("sql.js").then((m) => m.default({ locateFile: locate ?? (() => "/vendor/sql-wasm.wasm") }));
  return sql;
}

export const isSqlite = (b: Uint8Array) => b.length > 16 && new TextDecoder().decode(b.subarray(0, 15)) === "SQLite format 3";

function tables(db: Database): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const res = db.exec("select name from sqlite_master where type='table'");
  for (const [name] of res[0]?.values ?? []) {
    const cols = db.exec(`pragma table_info("${String(name).replace(/"/g, "")}")`)[0]?.values.map((r) => String(r[1]).toLowerCase()) ?? [];
    out.set(String(name).toLowerCase(), cols);
  }
  return out;
}
const pick = (cols: string[], ...names: string[]) => names.find((n) => cols.includes(n));

function rows(db: Database, q: string): Array<Record<string, unknown>> {
  const r = db.exec(q)[0];
  if (!r) return [];
  return r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c.toLowerCase(), v[i]])));
}

function wordsToText(words: string): string {
  return (words.trimStart().startsWith("{\\rtf") ? rtfToText(words) : words).replace(/\r\n?/g, "\n");
}

function songFrom(meta: Record<string, unknown>, words: string, lang: Lang): ParsedSong {
  return {
    ...emptyParsed(),
    ...parseLyricsText(wordsToText(words), lang),
    title: String(meta.title ?? "").trim(),
    author: String(meta.author ?? "").trim(),
    ccli: String(meta.ccli ?? "").replace(/\D/g, ""),
    style: words.trimStart().startsWith("{\\rtf") ? rtfStyle(words) : undefined,
  };
}

/**
 * Abre una o varias bases de EasyWorship y devuelve las canciones.
 * `files`: Songs.db y SongWords.db (las dos), o el main.db de un .ewsx.
 */
export async function importEasyWorshipDbs(files: Uint8Array[], lang: Lang = "es", locate?: (f: string) => string): Promise<ParsedSong[]> {
  const SQL = await loadSqlJs(locate);
  const dbs = files.map((f) => new SQL.Database(f));
  try {
    let songTable: { db: Database; name: string; cols: string[] } | null = null;
    let wordTable: { db: Database; name: string; cols: string[] } | null = null;
    let slideTable: { db: Database; name: string; cols: string[] } | null = null;
    for (const db of dbs) {
      for (const [name, cols] of tables(db)) {
        if ((name === "song" || name === "presentation") && cols.includes("title")) songTable ??= { db, name, cols };
        if (name === "word" && pick(cols, "words")) wordTable ??= { db, name, cols };
        if (name === "slide" && pick(cols, "rtf_content", "words", "content")) slideTable ??= { db, name, cols };
      }
    }
    if (!songTable) throw new Error("ew-nosongs");
    const c = songTable.cols;
    const ccli = pick(c, "ccli_no", "ccli_number", "reference_number", "song_number");
    const meta = rows(
      songTable.db,
      `select rowid as id, title${pick(c, "author") ? ", author" : ""}${ccli ? `, ${ccli} as ccli` : ""}${pick(c, "words") ? ", words" : ""} from ${songTable.name}`,
    );

    const words = new Map<number, string[]>();
    if (wordTable) {
      const fk = pick(wordTable.cols, "song_id", "presentation_id") ?? "song_id";
      for (const r of rows(wordTable.db, `select ${fk} as fk, words from ${wordTable.name} order by rowid`)) words.set(Number(r.fk), [...(words.get(Number(r.fk)) ?? []), String(r.words ?? "")]);
    } else if (slideTable) {
      const fk = pick(slideTable.cols, "presentation_id", "song_id") ?? "presentation_id";
      const col = pick(slideTable.cols, "rtf_content", "words", "content")!;
      const ord = pick(slideTable.cols, "order_index", "position", "slide_order") ?? "rowid";
      for (const r of rows(slideTable.db, `select ${fk} as fk, ${col} as words from ${slideTable.name} order by ${fk}, ${ord}`)) {
        const t = String(r.words ?? "");
        words.set(Number(r.fk), [...(words.get(Number(r.fk)) ?? []), t.trimStart().startsWith("{\\rtf") ? rtfToText(t) : t]);
      }
    }

    return meta
      .map((m) => {
        const w = words.get(Number(m.id)) ?? (m.words ? [String(m.words)] : []);
        const joined = w.length > 1 ? w.map(wordsToText).join("\n\n") : (w[0] ?? "");
        return songFrom(m, joined, lang);
      })
      .filter((s) => s.title || s.sections.length);
  } finally {
    dbs.forEach((d) => d.close());
  }
}
