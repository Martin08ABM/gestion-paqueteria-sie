"use client";

import { useEffect } from "react";

export default function PwaRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      // Remove the previous local worker, which cached development bundles.
      void navigator.serviceWorker.getRegistration("/").then(async registration => {
        if (registration?.active?.scriptURL !== new URL("/sw.js", location.origin).href) return;
        await registration.unregister();
        await caches.delete("sie-paquetes-pwa-v1");
      }).catch(() => {});
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // PWA enhancements are optional; the website keeps working without them.
      });
  }, []);

  return null;
}
