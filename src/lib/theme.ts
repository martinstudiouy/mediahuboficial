"use client";

import { useCallback, useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
// v2: desde 2026-12-11 el oscuro es el predeterminado para todos; una elección
// "claro" guardada con la clave vieja no se arrastra.
const KEY = "mediahub-theme-v2";

/** Script que se ejecuta antes de pintar para evitar el destello de tema. */
export const THEME_SCRIPT = `(function(){var d=document.documentElement;try{localStorage.removeItem('mediahub-theme');if(localStorage.getItem('${KEY}')==='light'){d.style.colorScheme='light';d.style.background='#f3f1ec';return}}catch(e){}d.classList.add('dark')})()`;

const listeners = new Set<() => void>();

function read(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function setTheme(theme: Theme): void {
  const d = document.documentElement;
  d.classList.toggle("dark", theme === "dark");
  // El fondo y el esquema iniciales van en línea (antes del CSS); al cambiar, manda la hoja de estilos.
  d.style.background = "";
  d.style.colorScheme = "";
  localStorage.setItem(KEY, theme);
  for (const l of listeners) l();
}

export function useTheme(): [Theme, (t: Theme) => void, () => void] {
  const theme = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => "dark" as Theme,
  );
  const toggle = useCallback(() => setTheme(read() === "dark" ? "light" : "dark"), []);
  return [theme, setTheme, toggle];
}
