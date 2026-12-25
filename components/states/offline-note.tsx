"use client";

import { useEffect } from "react";
import { showToast } from "@/components/ui/toast";

const tell = () =>
  showToast("You’re offline. Planning works, but other pages may not open.", {
    isAlwaysSeen: true,
  });

/** Says once, where every message stands, that the connection is gone. */
export function OfflineNote() {
  useEffect(() => {
    if (!navigator.onLine) {
      tell();
    }
    window.addEventListener("offline", tell);
    return () => window.removeEventListener("offline", tell);
  }, []);
  return null;
}
