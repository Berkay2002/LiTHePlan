"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const FinderSheet = dynamic(
  () =>
    import("./finder-sheet").then(
      (module) => module.FinderSheet,
      () => () => null
    ),
  { loading: () => null }
);

const FIELDS = "input, textarea, select, [contenteditable], [role=dialog]";

/**
 * Search by keyboard, on every page: Ctrl K or / goes to the page's own search field, or opens one where there is none.
 * The arrow keys go from the field through the rows and back.
 */
export function Finder() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isCtrlK =
        event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      if (isCtrlK || (event.key === "/" && !target.closest(FIELDS))) {
        if (document.querySelector("[role=dialog]")) {
          return;
        }
        event.preventDefault();
        const field = document.querySelector<HTMLInputElement>("#search");
        if (field) {
          field.focus();
          field.select();
        } else {
          setIsOpen(true);
        }
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        step(event, target);
      }
    };
    // Before anything else hears it: an open sheet keeps the arrow keys to itself
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return isOpen ? <FinderSheet onClose={() => setIsOpen(false)} /> : null;
}

function step(event: KeyboardEvent, from: HTMLElement) {
  if (!from.matches("[type=search], .row-link")) {
    return;
  }
  const around = from.closest("[role=dialog]") ?? document;
  const stops = [
    ...around.querySelectorAll<HTMLElement>("[type=search], .row-link"),
  ];
  const next =
    stops[stops.indexOf(from) + (event.key === "ArrowDown" ? 1 : -1)];
  if (next) {
    event.preventDefault();
    next.focus();
  }
}
