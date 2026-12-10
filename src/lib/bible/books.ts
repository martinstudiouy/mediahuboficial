/**
 * Canon de 66 libros con nombres en español, inglés y portugués y abreviaturas comunes.
 * El índice (0..65) coincide con el orden de los archivos en /public/bibles.
 */
export type Locale = "es" | "en" | "pt";

export interface BookInfo {
  index: number;
  es: string;
  en: string;
  pt: string;
  /** Abreviaturas extra (sin tildes ni puntos, en minúsculas). */
  aliases: string[];
}

const RAW: Array<[string, string, string, string]> = [
  ["Génesis", "Genesis", "Gênesis", "gn gen ge"],
  ["Éxodo", "Exodus", "Êxodo", "ex exo exod"],
  ["Levítico", "Leviticus", "Levítico", "lv lev le"],
  ["Números", "Numbers", "Números", "nm num nu"],
  ["Deuteronomio", "Deuteronomy", "Deuteronômio", "dt deut deu"],
  ["Josué", "Joshua", "Josué", "jos josh"],
  ["Jueces", "Judges", "Juízes", "jue jc judg jdg jz"],
  ["Rut", "Ruth", "Rute", "rt ru"],
  ["1 Samuel", "1 Samuel", "1 Samuel", "1s 1sa 1sam 1sm"],
  ["2 Samuel", "2 Samuel", "2 Samuel", "2s 2sa 2sam 2sm"],
  ["1 Reyes", "1 Kings", "1 Reis", "1r 1re 1rey 1ki 1kgs 1rs"],
  ["2 Reyes", "2 Kings", "2 Reis", "2r 2re 2rey 2ki 2kgs 2rs"],
  ["1 Crónicas", "1 Chronicles", "1 Crônicas", "1cr 1cro 1chr 1ch"],
  ["2 Crónicas", "2 Chronicles", "2 Crônicas", "2cr 2cro 2chr 2ch"],
  ["Esdras", "Ezra", "Esdras", "esd ezr"],
  ["Nehemías", "Nehemiah", "Neemias", "neh ne"],
  ["Ester", "Esther", "Ester", "est es"],
  ["Job", "Job", "Jó", "job jb"],
  ["Salmos", "Psalms", "Salmos", "sal sl ps psa salmo psalm"],
  ["Proverbios", "Proverbs", "Provérbios", "pr pro prov pv"],
  ["Eclesiastés", "Ecclesiastes", "Eclesiastes", "ec ecl eccl qo"],
  ["Cantares", "Song of Solomon", "Cânticos", "cnt cant ct song sos ss"],
  ["Isaías", "Isaiah", "Isaías", "is isa"],
  ["Jeremías", "Jeremiah", "Jeremias", "jer jr"],
  ["Lamentaciones", "Lamentations", "Lamentações", "lm lam"],
  ["Ezequiel", "Ezekiel", "Ezequiel", "ez eze ezek"],
  ["Daniel", "Daniel", "Daniel", "dn dan"],
  ["Oseas", "Hosea", "Oséias", "os hos"],
  ["Joel", "Joel", "Joel", "jl joel"],
  ["Amós", "Amos", "Amós", "am amos"],
  ["Abdías", "Obadiah", "Obadias", "abd ob obad"],
  ["Jonás", "Jonah", "Jonas", "jon jnh"],
  ["Miqueas", "Micah", "Miquéias", "mi miq mic mq"],
  ["Nahúm", "Nahum", "Naum", "nah na"],
  ["Habacuc", "Habakkuk", "Habacuque", "hab"],
  ["Sofonías", "Zephaniah", "Sofonias", "sof zep zeph sf"],
  ["Hageo", "Haggai", "Ageu", "hag hg ag"],
  ["Zacarías", "Zechariah", "Zacarias", "zac zec zech zc"],
  ["Malaquías", "Malachi", "Malaquias", "mal ml"],
  ["Mateo", "Matthew", "Mateus", "mt mat matt"],
  ["Marcos", "Mark", "Marcos", "mr mc mar mk mrk"],
  ["Lucas", "Luke", "Lucas", "lc luc lk luk"],
  ["Juan", "John", "João", "jn jua joh jo"],
  ["Hechos", "Acts", "Atos", "hch hech hc act at"],
  ["Romanos", "Romans", "Romanos", "ro rom rm"],
  ["1 Corintios", "1 Corinthians", "1 Coríntios", "1co 1cor"],
  ["2 Corintios", "2 Corinthians", "2 Coríntios", "2co 2cor"],
  ["Gálatas", "Galatians", "Gálatas", "ga gal gl"],
  ["Efesios", "Ephesians", "Efésios", "ef efe eph"],
  ["Filipenses", "Philippians", "Filipenses", "fil flp php phil fp"],
  ["Colosenses", "Colossians", "Colossenses", "col cl"],
  ["1 Tesalonicenses", "1 Thessalonians", "1 Tessalonicenses", "1ts 1tes 1th 1thess"],
  ["2 Tesalonicenses", "2 Thessalonians", "2 Tessalonicenses", "2ts 2tes 2th 2thess"],
  ["1 Timoteo", "1 Timothy", "1 Timóteo", "1ti 1tim 1tm"],
  ["2 Timoteo", "2 Timothy", "2 Timóteo", "2ti 2tim 2tm"],
  ["Tito", "Titus", "Tito", "tit tt"],
  ["Filemón", "Philemon", "Filemom", "flm phm philem fm"],
  ["Hebreos", "Hebrews", "Hebreus", "he heb hb"],
  ["Santiago", "James", "Tiago", "stg sant jas jm tg"],
  ["1 Pedro", "1 Peter", "1 Pedro", "1p 1pe 1ped 1pt 1pet"],
  ["2 Pedro", "2 Peter", "2 Pedro", "2p 2pe 2ped 2pt 2pet"],
  ["1 Juan", "1 John", "1 João", "1jn 1jua 1joh 1jo"],
  ["2 Juan", "2 John", "2 João", "2jn 2jua 2joh 2jo"],
  ["3 Juan", "3 John", "3 João", "3jn 3jua 3joh 3jo"],
  ["Judas", "Jude", "Judas", "jud jd"],
  ["Apocalipsis", "Revelation", "Apocalipse", "ap apoc rev rv apc"],
];

export const BOOKS: BookInfo[] = RAW.map(([es, en, pt, aliases], index) => ({
  index,
  es,
  en,
  pt,
  aliases: aliases.split(" "),
}));

export function bookName(index: number, locale: Locale = "es"): string {
  const book = BOOKS[index];
  return book ? book[locale] : "";
}
