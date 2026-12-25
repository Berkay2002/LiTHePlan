"use client";

import { useSyncExternalStore } from "react";
import "./states.css";

const subscribe = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/** The list and the plan work without a connection; opening another page doesn't. */
export function OfflineNote() {
  const isOffline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false
  );
  return (
    <div className={isOffline ? "offline" : undefined} role="status">
      {isOffline ? (
        <p className="wrap">
          You’re offline. You can go on planning here, but other pages may not
          open.
        </p>
      ) : null}
    </div>
  );
}
