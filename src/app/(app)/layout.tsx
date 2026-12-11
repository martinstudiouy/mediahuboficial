import { Providers } from "@/components/providers";

/** Todo lo que no es la portada usa la sesión, el idioma y los avisos. */
export default function AppGroupLayout({ children }: LayoutProps<"/">) {
  return <Providers>{children}</Providers>;
}
