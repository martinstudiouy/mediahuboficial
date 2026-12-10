// Descarga y convierte las Biblias de dominio público si no están en public/bibles.
// Lo usa el build en la nube (Vercel) para no subir 12 MB de JSON con el código.
// Misma conversión que scripts/import_bible.py.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const SOURCE = "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json";
const VERSIONS = [
  { file: "SpaRV", id: "rv1909", name: "Reina-Valera 1909", lang: "es", license: "Dominio público" },
  { file: "KJV", id: "kjv", name: "King James Version", lang: "en", license: "Public domain" },
  { file: "PorBLivre", id: "blivre", name: "Bíblia Livre", lang: "pt", license: "CC BY 3.0 BR" },
];

const clean = (t) => t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

mkdirSync("public/bibles", { recursive: true });
for (const v of VERSIONS) {
  const out = `public/bibles/${v.id}.json`;
  if (existsSync(out)) continue;
  const res = await fetch(`${SOURCE}/${v.file}.json`);
  if (!res.ok) throw new Error(`No se pudo descargar ${v.file}: ${res.status}`);
  const data = await res.json();
  if (data.books.length !== 66) throw new Error(`${v.file}: se esperaban 66 libros`);
  const books = data.books.map((b) =>
    [...b.chapters].sort((a, c) => a.chapter - c.chapter).map((ch) => [...ch.verses].sort((a, c) => a.verse - c.verse).map((x) => clean(x.text))),
  );
  writeFileSync(out, JSON.stringify({ id: v.id, name: v.name, lang: v.lang, license: v.license, books }));
  console.log(`Biblia ${v.id} lista`);
}
