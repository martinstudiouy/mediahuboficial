import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mediahub",
    short_name: "Mediahub",
    description: "Letras, Biblia y presentación para iglesias. En la nube y sin conexión.",
    start_url: "/app",
    display: "standalone",
    background_color: "#0a0b0a",
    theme_color: "#0a0b0a",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
