import { type RefObject, useEffect } from "react";

const STEPS: Record<string, [number, number]> = {
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
};

/**
 * Makes a board of buttons one stop for the Tab key. The arrow keys then go to the nearest button in that direction,
 * as the eye sees it, whatever the order in the page. Buttons that `among` leaves out keep their own stop.
 */
export function useArrowKeys(
  board: RefObject<HTMLElement | null>,
  among = "button"
) {
  // After every change of the plan: buttons have come and gone.
  useEffect(() => {
    const buttons = board.current?.querySelectorAll<HTMLElement>(among) ?? [];
    const isIn = [...buttons].some((button) => button.tabIndex === 0);
    if (buttons.length > 0 && !(isIn && board.current?.dataset.keys)) {
      for (const [index, button] of buttons.entries()) {
        button.tabIndex = index === 0 ? 0 : -1;
      }
      board.current?.setAttribute("data-keys", "");
      return;
    }
    const first = [...buttons].find((button) => button.tabIndex === 0);
    for (const button of buttons) {
      button.tabIndex = button === first ? 0 : -1;
    }
  });

  useEffect(() => {
    const element = board.current;
    const onKey = (event: KeyboardEvent) => {
      const step = STEPS[event.key];
      const from = (event.target as HTMLElement).closest<HTMLElement>(among);
      if (!(step && from && element)) {
        return;
      }
      event.preventDefault();
      findNext(element.querySelectorAll(among), from, step)?.focus();
    };
    const onFocus = (event: FocusEvent) => {
      const button = (event.target as HTMLElement).closest(among);
      if (!button) {
        return;
      }
      for (const other of element?.querySelectorAll<HTMLElement>(among) ?? []) {
        other.tabIndex = other === button ? 0 : -1;
      }
    };
    element?.addEventListener("keydown", onKey);
    element?.addEventListener("focusin", onFocus);
    return () => {
      element?.removeEventListener("keydown", onKey);
      element?.removeEventListener("focusin", onFocus);
    };
  }, [among, board]);
}

const findNext = (
  buttons: Iterable<HTMLElement>,
  from: HTMLElement,
  [right, down]: [number, number]
) => {
  const here = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let shortest = Number.POSITIVE_INFINITY;
  for (const button of buttons) {
    const there = button.getBoundingClientRect();
    const aside = Math.max(there.left - here.right, here.left - there.right, 0);
    const above = Math.max(there.top - here.bottom, here.top - there.bottom, 0);
    // Its middle lies past this button's edge, so what only stands a step to the side doesn't count.
    const isAhead =
      (right > 0 && (there.left + there.right) / 2 > here.right) ||
      (right < 0 && (there.left + there.right) / 2 < here.left) ||
      (down > 0 && (there.top + there.bottom) / 2 > here.bottom) ||
      (down < 0 && (there.top + there.bottom) / 2 < here.top);
    // Aside counts double, so that the arrow keeps to its row or column.
    const distance = right ? aside + above * 2 : above + aside * 2;
    if (isAhead && distance < shortest) {
      best = button;
      shortest = distance;
    }
  }
  return best;
};
