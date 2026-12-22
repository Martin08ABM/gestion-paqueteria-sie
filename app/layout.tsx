import type { Metadata } from "next";
import PwaRegistration from "./pwa-registration";
import RealtimeRoot from "./realtime-root";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIE Paquetes | Gestión de recepción",
  description: "Gestión interna de recepción de paquetes",
  applicationName: "SIE Paquetes",
  appleWebApp: { capable: true, title: "SIE Paquetes", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body><PwaRegistration/><RealtimeRoot>{children}</RealtimeRoot></body></html>;
}
