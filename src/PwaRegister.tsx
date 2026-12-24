"use client";

import { useEffect } from "react";

/** Registers the service worker (production only) so the app is installable
 *  and works offline after the first visit. Required by PWA Builder. */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline support is progressive enhancement; ignore failures */
      });
    }
  }, []);
  return null;
}
