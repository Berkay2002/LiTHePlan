import { type RefObject, useEffect, useRef } from "react";
import type { StudentProfile } from "@/types/profile";

const SHEET_CLOSES_IN_MS = 350;

/**
 * The button that was pressed can go away with its course. The keyboard then goes on from `place`,
 * not from the top of the page.
 */
export function useKeptFocus(
  place: RefObject<HTMLElement | null>,
  plan: StudentProfile | null,
  isSheetOpen: boolean
) {
  const last = useRef<EventTarget | null>(null);

  useEffect(() => {
    const onFocus = ({ target }: FocusEvent) => {
      last.current = target;
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  useEffect(() => {
    if (isSheetOpen || !plan) {
      return;
    }
    const timer = setTimeout(() => {
      const isGone = last.current instanceof Node && !last.current.isConnected;
      if (isGone && document.activeElement === document.body) {
        place.current?.focus({ preventScroll: true });
      }
    }, SHEET_CLOSES_IN_MS);
    return () => clearTimeout(timer);
  }, [place, plan, isSheetOpen]);
}
