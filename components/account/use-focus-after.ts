import { type RefObject, useEffect } from "react";

const SHEET_CLOSES_IN_MS = 350;

/**
 * What was pressed can go away with what it did. The keyboard then goes on from `place`, not from the top of the page.
 * `done` says what has been done; nothing happens while it is false or 0.
 */
export function useFocusAfter(
  place: RefObject<HTMLElement | null>,
  done: number | string | false
) {
  useEffect(() => {
    if (!done) {
      return;
    }
    const goOn = () => {
      if (document.activeElement === document.body) {
        place.current?.focus();
      }
    };
    goOn();
    const timer = setTimeout(goOn, SHEET_CLOSES_IN_MS);
    return () => clearTimeout(timer);
  }, [place, done]);
}
