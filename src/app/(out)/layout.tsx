import { I18nProvider } from "@/lib/i18n";

/** Pantallas con enlace (TV, otra PC, OBS): sin sesión ni base local, solo el idioma. */
export default function OutputGroupLayout({ children }: LayoutProps<"/">) {
  return <I18nProvider>{children}</I18nProvider>;
}
