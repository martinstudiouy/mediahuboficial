"""Convierte un JSON de scrollmapper/bible_databases al formato compacto de Mediahub.

Uso: python3 -I scripts/import_bible.py <entrada.json> <salida.json> <id> <nombre> <idioma> <licencia>

Formato de salida: {"id","name","lang","license","books":[[ [v1, v2, ...] por capítulo ] x 66]}
El orden de libros es el canon protestante de 66 libros (ver src/lib/bible/books.ts).
"""
import json
import re
import sys


def clean(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)  # marcas de Strong u otras etiquetas
    text = re.sub(r"\s+", " ", text).strip()
    return text


def main() -> None:
    src, dst, vid, name, lang, license_ = sys.argv[1:7]
    data = json.load(open(src, encoding="utf-8"))
    books = data["books"]
    if len(books) != 66:
        raise SystemExit(f"Se esperaban 66 libros, hay {len(books)}")
    out_books = []
    for book in books:
        chapters = []
        for ch in sorted(book["chapters"], key=lambda c: c["chapter"]):
            verses = sorted(ch["verses"], key=lambda v: v["verse"])
            chapters.append([clean(v["text"]) for v in verses])
        out_books.append(chapters)
    out = {"id": vid, "name": name, "lang": lang, "license": license_, "books": out_books}
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
