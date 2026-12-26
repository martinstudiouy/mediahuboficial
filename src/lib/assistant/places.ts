/** Páginas a las que el asistente puede llevar y elementos que puede señalar en pantalla. */
export const PAGES = {
  presentar: "/app",
  letras: "/app/letras",
  biblia: "/app/biblia",
  medios: "/app/medios",
  anuncios: "/app/anuncios",
  servicios: "/app/servicios",
  ajustes: "/app/ajustes",
  marca: "/app/ajustes/marca",
} as const;

export type PageId = keyof typeof PAGES;
export const PAGE_IDS = Object.keys(PAGES) as [PageId, ...PageId[]];

/** `page` solo si el elemento existe en una página; los de la barra superior están siempre. */
export const TARGETS = {
  service: { selector: '[data-tour="service"]', page: "presentar" },
  library: { selector: '[data-tour="library"]', page: "presentar" },
  slides: { selector: '[data-tour="slides"]', page: "presentar" },
  output: { selector: '[data-tour="output"]', page: "presentar" },
  transitions: { selector: '[data-tour="transitions"]', page: "presentar" },
  "open-output": { selector: '[data-tour="open-output"]' },
  stage: { selector: '[data-tour="stage"]' },
  remote: { selector: '[data-tour="remote"]' },
  screens: { selector: '[data-testid="open-screens"]' },
  help: { selector: '[data-tour="help"]' },
  search: { selector: '[data-tour="search"]' },
  "account-menu": { selector: '[data-tour="account-menu"]' },
  "find-lyrics": { selector: '[data-tour="find-lyrics"]', page: "letras" },
  "import-songs": { selector: '[data-tour="import-songs"]', page: "letras" },
  "new-song": { selector: '[data-tour="new-song"]', page: "letras" },
} as const satisfies Record<string, { selector: string; page?: PageId }>;

export type TargetId = keyof typeof TARGETS;
export const TARGET_IDS = Object.keys(TARGETS) as [TargetId, ...TargetId[]];
