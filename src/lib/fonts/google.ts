/**
 * Catálogo completo de Google Fonts (≈1.900 familias, licencias libres).
 * La lista vive en /fonts/google-fonts.json (se genera desde google-font-metadata)
 * y se carga solo al abrir el selector. Cada familia se descarga recién cuando se
 * usa; el service worker guarda en el equipo los archivos ya usados, así siguen
 * funcionando sin conexión.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

export type FontCategory = "sans" | "serif" | "display" | "handwriting" | "mono";
export interface CatalogFont {
  family: string;
  category: FontCategory;
  weights: number[];
  italic: boolean;
}

const CAT: Record<string, FontCategory> = { s: "sans", r: "serif", d: "display", h: "handwriting", m: "mono" };

let catalog: Promise<CatalogFont[]> | null = null;
export function loadCatalog(): Promise<CatalogFont[]> {
  catalog ??= fetch("/fonts/google-fonts.json")
    .then((r) => (r.ok ? r.json() : []))
    .then((rows: Array<[string, string, number[], number]>) =>
      rows.map(([family, c, weights, italic]) => ({ family, category: CAT[c] ?? "sans", weights, italic: italic === 1 })),
    )
    .catch(() => {
      catalog = null;
      return [];
    });
  return catalog;
}

export function useFontCatalog(): CatalogFont[] | null {
  const [list, setList] = useState<CatalogFont[] | null>(null);
  useEffect(() => {
    let alive = true;
    void loadCatalog().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, []);
  return list;
}

/** Fuentes del sistema o de la app que no hay que pedir a Google. */
const LOCAL = new Set(["Open Sauce One", "Raleway", "system-ui", "Georgia", "Arial", "Helvetica"]);

export function fontCss(family: string, fallback: FontCategory = "sans"): string {
  const fb = fallback === "serif" ? "Georgia, serif" : fallback === "mono" ? "ui-monospace, monospace" : fallback === "handwriting" ? "cursive" : "system-ui, sans-serif";
  return `"${family}", ${fb}`;
}

export function googleCssUrl(family: string, weights: number[] = [400, 700], italic = false, text?: string): string {
  const fam = encodeURIComponent(family).replace(/%20/g, "+");
  const w = [...new Set(weights)].sort((a, b) => a - b);
  const axis = italic ? `ital,wght@${[...w.map((x) => `0,${x}`), ...w.map((x) => `1,${x}`)].join(";")}` : `wght@${w.join(";")}`;
  return `https://fonts.googleapis.com/css2?family=${fam}:${axis}&display=swap${text ? `&text=${encodeURIComponent(text)}` : ""}`;
}

const injected = new Set<string>();
function inject(href: string, doc: Document = document) {
  const key = `${href}`;
  if (injected.has(key) && doc === document) return;
  injected.add(key);
  const link = doc.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.mhFont = "1";
  doc.head.appendChild(link);
}

/** Carga una familia completa (todas sus variantes de peso) para usarla en diapositivas. */
export async function ensureFont(family: string | undefined | null): Promise<void> {
  if (!family || typeof document === "undefined" || LOCAL.has(family)) return;
  const list = await loadCatalog();
  const f = list.find((x) => x.family === family);
  if (!f) return;
  inject(googleCssUrl(f.family, f.weights, f.italic));
}

/** Vista previa liviana: solo las letras del nombre (pocos KB por familia). */
export function previewFont(family: string, weights: number[]) {
  if (typeof document === "undefined" || LOCAL.has(family)) return;
  const w = weights.includes(400) ? [400] : [weights[0]];
  inject(googleCssUrl(family, w, false, `${family} Aa`));
}

export function useEnsureFont(family: string | undefined | null) {
  useEffect(() => {
    void ensureFont(family);
  }, [family]);
}

// Favoritos y recientes (en este equipo).
const FAV_KEY = "mediahub-font-favs";
const RECENT_KEY = "mediahub-font-recent";
const listeners = new Set<() => void>();
const readList = (k: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
let favCache: { raw: string | null; list: string[] } = { raw: null, list: [] };
function favSnapshot(): string[] {
  const raw = localStorage.getItem(FAV_KEY);
  if (raw !== favCache.raw) favCache = { raw, list: readList(FAV_KEY) };
  return favCache.list;
}
const EMPTY: string[] = [];

export function useFontFavorites(): [string[], (family: string) => void] {
  const favs = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    favSnapshot,
    () => EMPTY,
  );
  const toggle = (family: string) => {
    const cur = readList(FAV_KEY);
    const next = cur.includes(family) ? cur.filter((f) => f !== family) : [family, ...cur];
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
    listeners.forEach((l) => l());
  };
  return [favs, toggle];
}

export function rememberRecent(family: string) {
  const next = [family, ...readList(RECENT_KEY).filter((f) => f !== family)].slice(0, 8);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}
export function recentFonts(): string[] {
  return typeof window === "undefined" ? [] : readList(RECENT_KEY);
}

/** Búsqueda sin acentos ni mayúsculas, primero las que empiezan con el texto. */
export function searchFonts(list: CatalogFont[], query: string, category: FontCategory | "all" = "all"): CatalogFont[] {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const q = norm(query.trim());
  const pool = category === "all" ? list : list.filter((f) => f.category === category);
  if (!q) return pool;
  const starts: CatalogFont[] = [];
  const contains: CatalogFont[] = [];
  for (const f of pool) {
    const n = norm(f.family);
    if (n.startsWith(q)) starts.push(f);
    else if (n.includes(q)) contains.push(f);
  }
  return [...starts, ...contains];
}
