import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations/es-ES";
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
  return <html lang="es"><body><PwaRegistration/><ClerkProvider localization={esES} appearance={{ variables: {
    colorPrimary: "#4a8079",
    colorBackground: "#20272a",
    colorForeground: "#e4e9e9",
    colorMuted: "#293235",
    colorMutedForeground: "#aab5b8",
    colorInput: "#171d20",
    colorInputForeground: "#e4e9e9",
    colorBorder: "#414c50",
    colorRing: "#78aaa4",
    borderRadius: "0.7rem",
    fontFamily: "inherit",
  } }}><RealtimeRoot>{children}</RealtimeRoot></ClerkProvider></body></html>;
}
