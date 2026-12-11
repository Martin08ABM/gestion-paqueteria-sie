import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SIE Paquetes",
    short_name: "SIE Paquetes",
    description: "Gestión interna de recepción de paquetes",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#151a1e",
    theme_color: "#1b2125",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
