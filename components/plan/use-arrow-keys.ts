import { type RefObject, useEffect } from "react";

const STEPS: Record<string, [number, number]> = {
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
};

/**
 * Makes a board of buttons one stop for the Tab key. The arrow keys then go to the nearest button in that direction,
 * as the eye sees it, whatever the order in the page.
 */
export function useArrowKeys(board: RefObject<HTMLElement | null>) {
  // After every change of the plan: buttons have come and gone.
  useEffect(() => {
    const buttons = board.current?.querySelectorAll("button") ?? [];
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
      const from = (event.target as HTMLElement).closest("button");
      if (!(step && from && element)) {
        return;
      }
      event.preventDefault();
      findNext(element, from, step)?.focus();
    };
    const onFocus = (event: FocusEvent) => {
      const button = (event.target as HTMLElement).closest("button");
      for (const other of element?.querySelectorAll("button") ?? []) {
        other.tabIndex = other === button ? 0 : -1;
      }
    };
    element?.addEventListener("keydown", onKey);
    element?.addEventListener("focusin", onFocus);
    return () => {
      element?.removeEventListener("keydown", onKey);
      element?.removeEventListener("focusin", onFocus);
    };
  }, [board]);
}

const findNext = (
  board: HTMLElement,
  from: HTMLElement,
  [right, down]: [number, number]
) => {
  const here = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let shortest = Number.POSITIVE_INFINITY;
  for (const button of board.querySelectorAll("button")) {
    const there = button.getBoundingClientRect();
    const along = right
      ? (there.left - here.left) * right
      : (there.top - here.top) * down;
    const across = Math.abs(
      right ? there.top - here.top : there.left - here.left
    );
    // Aside counts double, so that the arrow keeps to its row or column.
    const distance = along + across * 2;
    if (along > 1 && distance < shortest) {
      best = button;
      shortest = distance;
    }
  }
  return best;
};
