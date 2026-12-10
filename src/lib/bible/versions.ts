import type { Locale } from "./books";

export interface BibleVersionInfo {
  id: string;
  name: string;
  abbreviation: string;
  lang: Locale;
  license: string;
  /** true si se distribuye con la app; false si requiere licencia (se sirve desde el servidor, Fase 2). */
  bundled: boolean;
}

export const BIBLE_VERSIONS: BibleVersionInfo[] = [
  { id: "rv1909", name: "Reina-Valera 1909", abbreviation: "RV1909", lang: "es", license: "Dominio público", bundled: true },
  { id: "kjv", name: "King James Version", abbreviation: "KJV", lang: "en", license: "Public domain", bundled: true },
  { id: "blivre", name: "Bíblia Livre", abbreviation: "BLivre", lang: "pt", license: "CC BY 3.0 BR", bundled: true },
  { id: "rvr1960", name: "Reina-Valera 1960", abbreviation: "RVR1960", lang: "es", license: "© Sociedades Bíblicas Unidas", bundled: false },
  { id: "nvi", name: "Nueva Versión Internacional", abbreviation: "NVI", lang: "es", license: "© Biblica", bundled: false },
  { id: "ntv", name: "Nueva Traducción Viviente", abbreviation: "NTV", lang: "es", license: "© Tyndale House", bundled: false },
];

export const DEFAULT_VERSION_ID = "rv1909";

export function versionInfo(id: string): BibleVersionInfo | undefined {
  return BIBLE_VERSIONS.find((v) => v.id === id);
}
