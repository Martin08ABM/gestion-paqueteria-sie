"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || ("standalone" in navigator && Boolean(navigator.standalone));
    setInstalled(isStandalone);

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setInstallPrompt(null);
      return;
    }
    setShowHelp(value => !value);
  }

  return <div className="pwa-install-wrap">
    <button className="pwa-install-button" type="button" onClick={() => void install()} aria-expanded={showHelp}>
      <span aria-hidden="true">⇩</span> Instalar app
    </button>
    {showHelp && <div className="pwa-install-help" role="status">
      <strong>Añadir SIE Paquetes</strong>
      <p>{/iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? "En Safari, toca Compartir y luego “Añadir a pantalla de inicio”."
        : "Abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”."}</p>
      <button type="button" onClick={() => setShowHelp(false)} aria-label="Cerrar ayuda">×</button>
    </div>}
  </div>;
}
