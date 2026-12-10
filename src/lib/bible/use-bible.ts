"use client";

import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { getPassage, loadBible, searchText, type BibleData, type SearchHit, type Verse } from "./data";
import { parseReference, type BibleReference } from "./reference";

export function useBible(versionId: string | null): { bible: BibleData | null; loading: boolean; error: boolean } {
  const [loaded, setLoaded] = useState<{ id: string; bible: BibleData | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!versionId) return;
    let cancelled = false;
    loadBible(versionId)
      .then((b) => !cancelled && setLoaded({ id: versionId, bible: b, error: false }))
      .catch(() => !cancelled && setLoaded({ id: versionId, bible: null, error: true }));
    return () => {
      cancelled = true;
    };
  }, [versionId]);
  const current = loaded && loaded.id === versionId ? loaded : null;
  return { bible: current?.bible ?? null, loading: Boolean(versionId) && !current, error: current?.error ?? false };
}

export type BibleQueryResult =
  | { mode: "empty" }
  | { mode: "reference"; ref: BibleReference; verses: Verse[] }
  | { mode: "text"; hits: SearchHit[] };

/** Interpreta la consulta como referencia ("Jn 3:16") o, si no lo es, como búsqueda por texto. */
export function useBibleQuery(query: string, bible: BibleData | null): BibleQueryResult {
  const { locale } = useI18n();
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 180);
    return () => clearTimeout(id);
  }, [query]);

  return useMemo<BibleQueryResult>(() => {
    const q = debounced.trim();
    if (!q || !bible) return { mode: "empty" };
    const ref = parseReference(q, locale);
    if (ref) return { mode: "reference", ref, verses: getPassage(bible, ref) };
    if (q.length < 3) return { mode: "empty" };
    return { mode: "text", hits: searchText(bible, q.replace(/^"|"$/g, ""), locale) };
  }, [debounced, bible, locale]);
}
