/**
 * Importar versiones de la Biblia: Zefania XML, OSIS XML, USFM/USX (sueltos o en
 * zip), OpenSong XML, XML genérico libro/capítulo/versículo (Beblia y similares), JSON (scrollmapper y similares) y CSV/TSV.
 * Todo corre en el navegador: el archivo nunca sale del equipo salvo para
 * guardarse en el espacio de la iglesia.
 */
import { strFromU8, unzipSync } from "fflate";
import type { Locale } from "../books";
import { bookIndex } from "./books";

export type BibleFormat = "zefania" | "osis" | "usfm" | "usx" | "opensong" | "beblia" | "json" | "csv";

export interface ParsedBible {
  format: BibleFormat;
  name: string;
  abbreviation: string;
  lang: Locale;
  license: string;
  /** books[0..65][capítulo][versículo]; libros ausentes quedan vacíos. */
  books: string[][][];
  /** Libros que no son del canon de 66 (se omiten) y otros avisos. */
  skippedBooks: string[];
  verseCount: number;
}

export class BibleImportError extends Error {
  constructor(public code: "unknown" | "xml" | "empty" | "json" | "zip") {
    super(code);
  }
}

class Builder {
  books: string[][][] = Array.from({ length: 66 }, () => []);
  skipped = new Set<string>();
  count = 0;
  add(book: string | number | null | undefined, chapter: number, verse: number, text: string, fallbackIndex?: number) {
    let b = bookIndex(book);
    if (b === null && fallbackIndex !== undefined && fallbackIndex >= 0 && fallbackIndex < 66) b = fallbackIndex;
    if (b === null) {
      if (book !== null && book !== undefined && String(book).trim()) this.skipped.add(String(book).trim());
      return;
    }
    if (!(chapter >= 1) || !(verse >= 1)) return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    const chapters = this.books[b];
    while (chapters.length < chapter) chapters.push([]);
    const verses = chapters[chapter - 1];
    while (verses.length < verse) verses.push("");
    if (!verses[verse - 1]) this.count++;
    verses[verse - 1] = verses[verse - 1] ? `${verses[verse - 1]} ${clean}` : clean;
  }
  /** Agrega texto al versículo (para formatos con marcas de inicio). */
  append(b: number, chapter: number, verse: number, text: string) {
    this.add(b + 1, chapter, verse, text);
  }
}

function langOf(raw: string | null | undefined): Locale {
  const s = (raw ?? "").toLowerCase();
  if (/^(pt|por)/.test(s)) return "pt";
  if (/^(en|eng)/.test(s)) return "en";
  return "es";
}

function abbrFrom(name: string): string {
  const words = name.replace(/[()\[\]]/g, " ").split(/\s+/).filter(Boolean);
  const caps = words.map((w) => (/^\d+$/.test(w) ? w : w[0]?.toUpperCase() ?? "")).join("");
  return (caps || name).slice(0, 8);
}

function finish(b: Builder, format: BibleFormat, meta: { name?: string | null; abbreviation?: string | null; lang?: string | null; license?: string | null }, fileName: string): ParsedBible {
  if (b.count === 0) throw new BibleImportError("empty");
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const name = (meta.name ?? "").trim() || base || "Biblia importada";
  return {
    format,
    name: name.slice(0, 80),
    abbreviation: ((meta.abbreviation ?? "").trim() || abbrFrom(name)).slice(0, 12),
    lang: langOf(meta.lang),
    license: (meta.license ?? "").trim().slice(0, 200),
    books: b.books,
    skippedBooks: [...b.skipped].slice(0, 30),
    verseCount: b.count,
  };
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new BibleImportError("xml");
  return doc;
}

const byTag = (el: Element | Document, tag: string) => Array.from(el.getElementsByTagName(tag));
const attr = (el: Element, ...names: string[]) => {
  for (const n of names) {
    const v = el.getAttribute(n);
    if (v !== null) return v;
  }
  return null;
};

/** Texto de un elemento sin notas al pie ni referencias cruzadas. */
function textOf(el: Element): string {
  let out = "";
  const walk = (n: Node) => {
    if (n.nodeType === 3) out += n.nodeValue ?? "";
    else if (n.nodeType === 1) {
      const tag = (n as Element).tagName.toLowerCase();
      if (["note", "rf", "xref", "title", "fn", "f", "x"].includes(tag)) return;
      if (tag === "br") out += " ";
      n.childNodes.forEach(walk);
    }
  };
  el.childNodes.forEach(walk);
  return out;
}

function zefania(doc: Document, fileName: string): ParsedBible {
  const b = new Builder();
  const root = doc.documentElement;
  const info = byTag(doc, "INFORMATION")[0];
  const field = (tag: string) => (info ? byTag(info, tag)[0]?.textContent ?? null : null);
  byTag(doc, "BIBLEBOOK").forEach((book, i) => {
    const id = attr(book, "bnumber") ?? attr(book, "bname", "bsname");
    const fallback = attr(book, "bname", "bsname");
    byTag(book, "CHAPTER").forEach((ch) => {
      const c = Number(attr(ch, "cnumber"));
      byTag(ch, "VERS").forEach((v) => {
        const idx = bookIndex(id) ?? bookIndex(fallback);
        b.add(idx === null ? (fallback ?? id) : idx + 1, c, Number(attr(v, "vnumber")), textOf(v), idx === null ? undefined : idx);
      });
    });
    void i;
  });
  return finish(b, "zefania", { name: attr(root, "biblename") ?? field("title"), abbreviation: field("identifier"), lang: field("language"), license: field("rights") }, fileName);
}

function osis(doc: Document, fileName: string): ParsedBible {
  const b = new Builder();
  let current: [string, number, number] | null = null;
  const parseId = (id: string | null): [string, number, number] | null => {
    const m = /^([^.]+)\.(\d+)\.(\d+)/.exec((id ?? "").split(" ")[0]);
    return m ? [m[1], Number(m[2]), Number(m[3])] : null;
  };
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      if (current) b.add(current[0], current[1], current[2], n.nodeValue ?? "");
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as Element;
    const tag = el.localName.toLowerCase();
    if (tag === "note" || tag === "title" || tag === "rdg") return;
    if (tag === "verse") {
      if (el.getAttribute("eID")) {
        current = null;
        return;
      }
      if (el.getAttribute("sID")) {
        current = parseId(el.getAttribute("osisID") ?? el.getAttribute("sID"));
        return;
      }
      const id = parseId(el.getAttribute("osisID"));
      if (id) b.add(id[0], id[1], id[2], textOf(el));
      return;
    }
    el.childNodes.forEach(walk);
  };
  walk(doc.documentElement);
  const work = byTag(doc, "work")[0];
  const osisText = byTag(doc, "osisText")[0];
  return finish(
    b,
    "osis",
    {
      name: work ? byTag(work, "title")[0]?.textContent : null,
      abbreviation: osisText?.getAttribute("osisIDWork"),
      lang: osisText?.getAttribute("xml:lang") ?? (work ? byTag(work, "language")[0]?.textContent : null),
      license: work ? byTag(work, "rights")[0]?.textContent : null,
    },
    fileName,
  );
}

function opensong(doc: Document, fileName: string): ParsedBible {
  const b = new Builder();
  byTag(doc, "b").forEach((book, i) => {
    const name = attr(book, "n") ?? "";
    const idx = bookIndex(name);
    byTag(book, "c").forEach((ch) => {
      const c = Number(attr(ch, "n"));
      byTag(ch, "v").forEach((v) => {
        // Algunos archivos ponen rangos "1-2": se usa el primero.
        b.add(idx === null ? name : idx + 1, c, parseInt(attr(v, "n") ?? "0", 10), textOf(v), idx === null && !name ? i : undefined);
      });
    });
  });
  return finish(b, "opensong", { name: doc.documentElement.getAttribute("name") }, fileName);
}

function usx(docs: Array<{ doc: Document; name: string }>, fileName: string): ParsedBible {
  const b = new Builder();
  let lang: string | null = null;
  for (const { doc } of docs) {
    const bookEl = byTag(doc, "book")[0];
    const code = bookEl?.getAttribute("code") ?? null;
    let chapter = 0;
    let verse = 0;
    const walk = (n: Node) => {
      if (n.nodeType === 3) {
        if (chapter && verse) b.add(code, chapter, verse, n.nodeValue ?? "");
        return;
      }
      if (n.nodeType !== 1) return;
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === "book" || tag === "note") return;
      if (tag === "chapter") {
        if (el.getAttribute("eid")) return;
        chapter = Number(el.getAttribute("number"));
        verse = 0;
        return;
      }
      if (tag === "verse") {
        if (el.getAttribute("eid")) {
          verse = 0;
          return;
        }
        verse = parseInt(el.getAttribute("number") ?? "0", 10);
        return;
      }
      if (tag === "para") {
        const style = el.getAttribute("style") ?? "";
        if (/^(h|toc|mt|ms|mr|s|r|d|ide|rem|cl|sp)\d*$/.test(style)) return;
      }
      el.childNodes.forEach(walk);
    };
    walk(doc.documentElement);
    lang ??= doc.documentElement.getAttribute("language");
  }
  return finish(b, "usx", { lang }, fileName);
}

/** USFM: \id GEN, \c 1, \v 1 texto… (notas \f…\f* y \x…\x* se descartan). */
function usfm(files: Array<{ text: string; name: string }>, fileName: string): ParsedBible {
  const b = new Builder();
  let title: string | null = null;
  for (const { text } of files) {
    const id = /\\id\s+([1-3A-Z]{3})/.exec(text)?.[1] ?? null;
    if (!id) continue;
    const body = text
      .replace(/\\(f|fe|x|ef|ex)\s[\s\S]*?\\\1\*/g, " ")
      .replace(/\\w\s+([^|\\]*)(\|[^\\]*)?\\w\*/g, "$1")
      .replace(/\\\+?[a-z]+\d*\*/g, "");
    let chapter = 0;
    let verse = 0;
    for (const line of body.split(/\r?\n/)) {
      const parts = line.split(/(?=\\(?:c|v)\s)/);
      for (const part of parts) {
        const c = /^\\c\s+(\d+)/.exec(part);
        if (c) {
          chapter = Number(c[1]);
          verse = 0;
          continue;
        }
        const v = /^\\v\s+(\d+)(?:-\d+)?\s*([\s\S]*)$/.exec(part);
        if (v) {
          verse = Number(v[1]);
          b.add(id, chapter, verse, v[2].replace(/\\[a-z]+\d*\s?/g, " "));
          continue;
        }
        const marker = /^\\([a-z]+)\d*\s?/.exec(part.trim())?.[1] ?? "";
        if (["id", "ide", "h", "toc", "mt", "ms", "mr", "s", "r", "d", "rem", "cl", "sp", "c"].includes(marker)) {
          if (marker === "toc" && !title) title = null;
          continue;
        }
        if (chapter && verse && part.trim()) b.add(id, chapter, verse, part.replace(/\\[a-z]+\d*\s?/g, " "));
      }
    }
  }
  return finish(b, "usfm", { name: title }, fileName);
}

function json(text: string, fileName: string): ParsedBible {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new BibleImportError("json");
  }
  const b = new Builder();
  const d = data as Record<string, unknown>;
  const meta = (d?.metadata ?? d?.meta ?? d) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  // Formato propio de Mediahub: books[libro][capítulo][versículo].
  if (Array.isArray(d?.books) && Array.isArray((d.books as unknown[])[0])) {
    (d.books as string[][][]).forEach((chapters, bi) => chapters.forEach((vs, ci) => vs.forEach((t, vi) => b.add(bi + 1, ci + 1, vi + 1, String(t ?? "")))));
  } else if (Array.isArray(d?.books)) {
    // scrollmapper nuevo: books[{name, chapters[{chapter, verses[{verse, text}]}]}]
    (d.books as Array<Record<string, unknown>>).forEach((book, bi) => {
      const name = str(book.name) ?? str(book.book) ?? (book.id as string | number | undefined) ?? bi + 1;
      const chapters = (book.chapters ?? []) as Array<Record<string, unknown> | string[]>;
      chapters.forEach((ch, ci) => {
        if (Array.isArray(ch)) ch.forEach((t, vi) => b.add(name, ci + 1, vi + 1, String(t), bi));
        else ((ch.verses ?? []) as Array<Record<string, unknown>>).forEach((v, vi) => b.add(name, Number(ch.chapter ?? ci + 1), Number(v.verse ?? vi + 1), String(v.text ?? ""), bi));
      });
    });
  } else {
    // scrollmapper clásico: resultset.row[].field = [id, libro, capítulo, versículo, texto]; o lista plana.
    const rows = ((d?.resultset as Record<string, unknown> | undefined)?.row ?? (Array.isArray(data) ? data : (d?.verses ?? d?.rows))) as unknown[] | undefined;
    if (!Array.isArray(rows)) throw new BibleImportError("unknown");
    for (const row of rows) {
      const r = row as Record<string, unknown>;
      if (Array.isArray(r?.field)) {
        const [, bk, c, v, t] = r.field as unknown[];
        b.add(bk as number, Number(c), Number(v), String(t ?? ""));
      } else if (r && typeof r === "object") {
        b.add((r.book ?? r.book_id ?? r.b ?? r.book_name) as string, Number(r.chapter ?? r.c), Number(r.verse ?? r.v), String(r.text ?? r.t ?? ""));
      }
    }
  }
  return finish(b, "json", { name: str(meta?.name) ?? str(meta?.translation) ?? str(meta?.title), abbreviation: str(meta?.shortname) ?? str(meta?.abbreviation) ?? str(meta?.id), lang: str(meta?.lang) ?? str(meta?.language), license: str(meta?.license) ?? str(meta?.copyright) }, fileName);
}

/** Separa una línea CSV respetando comillas. */
function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function csv(text: string, fileName: string): ParsedBible {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) throw new BibleImportError("empty");
  const sep = [",", ";", "\t", "|"].map((s) => [s, splitCsv(lines[0], s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  let cols = { book: 0, chapter: 1, verse: 2, text: 3 };
  const head = splitCsv(lines[0], sep).map((h) => h.trim().toLowerCase());
  let start = 0;
  const find = (...names: string[]) => head.findIndex((h) => names.includes(h));
  if (!/^\d+$/.test(head[1] ?? "")) {
    const book = find("book", "libro", "livro", "b", "book_id", "book_name");
    const chapter = find("chapter", "capitulo", "capítulo", "c");
    const verse = find("verse", "versiculo", "versículo", "v");
    const txt = find("text", "texto", "t");
    if (book >= 0 && chapter >= 0 && verse >= 0 && txt >= 0) cols = { book, chapter, verse, text: txt };
    start = 1;
  }
  const b = new Builder();
  for (const line of lines.slice(start)) {
    const f = splitCsv(line, sep);
    // Si el texto es la última columna y trae el separador sin comillas, se une el resto.
    const isLast = cols.text === Math.max(cols.book, cols.chapter, cols.verse, cols.text);
    const textVal = isLast ? f.slice(cols.text).join(sep) : (f[cols.text] ?? "");
    b.add(f[cols.book], parseInt(f[cols.chapter], 10), parseInt(f[cols.verse], 10), textVal);
  }
  return finish(b, "csv", {}, fileName);
}

/** Hijos directos (o descendientes) con ese nombre, sin distinguir mayúsculas. */
const childrenNamed = (el: Element, ...names: string[]) => {
  const set = new Set(names);
  return Array.from(el.getElementsByTagName("*")).filter((c) => set.has(c.localName.toLowerCase()));
};

/**
 * XML genérico <book number|name><chapter number><verse number>: el formato
 * "Holy Bible XML" (Beblia, cientos de traducciones) y variantes parecidas.
 */
function genericXml(doc: Document, fileName: string): ParsedBible | null {
  const root = doc.documentElement;
  const books = childrenNamed(root, "book", "libro", "livro");
  if (!books.length) return null;
  const b = new Builder();
  books.forEach((book, i) => {
    const id = attr(book, "number", "n", "id", "bnumber", "osisID", "code", "name", "bname", "title");
    const name = attr(book, "name", "bname", "title", "n");
    const idx = bookIndex(id) ?? bookIndex(name);
    childrenNamed(book, "chapter", "capitulo", "capítulo", "c").forEach((ch, ci) => {
      const c = parseInt(attr(ch, "number", "n", "cnumber", "id") ?? String(ci + 1), 10);
      childrenNamed(ch, "verse", "versiculo", "versículo", "vers", "v").forEach((v, vi) => {
        const n = parseInt((attr(v, "number", "n", "vnumber", "id") ?? String(vi + 1)).replace(/^.*\D(?=\d+$)/, ""), 10);
        b.add(idx === null ? (name ?? id) : idx + 1, c, n, textOf(v), idx === null && !name ? i : undefined);
      });
    });
  });
  if (b.count === 0) return null;
  return finish(b, "beblia", { name: attr(root, "translation", "name", "title"), abbreviation: attr(root, "abbreviation", "abbr"), lang: attr(root, "language", "lang", "xml:lang"), license: attr(root, "copyright", "license") }, fileName);
}

function decode(bytes: Uint8Array): string {
  // UTF-16 (habitual en archivos guardados con programas de Windows), con o sin BOM.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.length > 4 && bytes[0] === 0x3c && bytes[1] === 0) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes.length > 4 && bytes[0] === 0 && bytes[1] === 0x3c) return new TextDecoder("utf-16be").decode(bytes);
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (!utf8.includes("\uFFFD")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes);
}

function isZip(bytes: Uint8Array) {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function fromText(text: string, fileName: string): ParsedBible {
  const t = text.replace(/^\uFEFF/, "").trimStart();
  if (t.startsWith("<")) {
    // El DOMParser rechaza una declaración encoding="utf-16" sobre texto ya decodificado.
    const doc = parseXml(t.replace(/^<\?xml[^>]*\?>/i, ""));
    const root = doc.documentElement.localName.toLowerCase();
    if (root === "xmlbible") return zefania(doc, fileName);
    if (root === "osis" || byTag(doc, "osisText").length) return osis(doc, fileName);
    if (root === "usx") return usx([{ doc, name: fileName }], fileName);
    if (root === "bible" && byTag(doc, "b").length) return opensong(doc, fileName);
    const generic = genericXml(doc, fileName);
    if (generic) return generic;
    throw new BibleImportError("unknown");
  }
  if (t.startsWith("{") || t.startsWith("[")) return json(t, fileName);
  if (/^\\id\s/m.test(t)) return usfm([{ text: t, name: fileName }], fileName);
  return csv(t, fileName);
}

/** Lee un archivo (o zip con USFM/USX o con un único archivo) y devuelve la Biblia lista para revisar. */
export function parseBibleFile(bytes: Uint8Array, fileName: string): ParsedBible {
  if (!isZip(bytes)) return fromText(decode(bytes), fileName);
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new BibleImportError("zip");
  }
  const files = Object.entries(entries).filter(([n, d]) => d.length && !n.endsWith("/") && !n.includes("__MACOSX"));
  const usfmFiles = files.filter(([n, d]) => /\.(usfm|sfm|ptx|txt)$/i.test(n) && /\\id\s/.test(strFromU8(d.subarray(0, 400))));
  if (usfmFiles.length) return usfm(usfmFiles.map(([n, d]) => ({ name: n, text: decode(d) })), fileName);
  const usxFiles = files.filter(([n]) => /\.usx$/i.test(n));
  if (usxFiles.length) return usx(usxFiles.map(([n, d]) => ({ name: n, doc: parseXml(decode(d)) })), fileName);
  const single = files.find(([n]) => /\.(xml|osis|json|csv|tsv|txt)$/i.test(n));
  if (single) return fromText(decode(single[1]), fileName);
  throw new BibleImportError("unknown");
}

/** Libros del canon que no trae el archivo (índices 0–65). */
export function missingBooks(books: string[][][]): number[] {
  return books.map((b, i) => (b.some((c) => c.some(Boolean)) ? -1 : i)).filter((i) => i >= 0);
}

export const BIBLE_ACCEPT = ".xml,text/xml,application/xml,.osis,.usfm,.sfm,.usx,.zip,.json,.csv,.tsv,.txt";
