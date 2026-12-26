/** La canción cambió por fuera del editor, que tiene su propio borrador. */
export const SONG_REPLACED = "mediahub:song-replaced";

export interface SongReplaced {
  id: string;
  /** Revisión local desde la que vale el cambio. */
  rev: number;
}
