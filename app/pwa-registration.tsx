"use client";

import { useEffect } from "react";

export default function PwaRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void navigator.serviceWorker.register("/sw.js", { scope: "/" })
      .catch(() => {
        // PWA enhancements are optional; the website keeps working without them.
      });
  }, []);

  return null;
}
