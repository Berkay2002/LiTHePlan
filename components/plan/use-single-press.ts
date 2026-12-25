import { useEffect } from "react";

/** For a finger. A mouse says itself what is a double click, by the student's own settings. */
const SAME_PRESS_MS = 500;
const SAME_PLACE_PX = 24;
/** Two presses on one button: it has changed what it does after the first, as from "Add" to "Remove". */
const SAME_BUTTON_MS = 350;

const findPressed = (target: EventTarget | null) =>
  target instanceof Element
    ? // The browser passes a press on a label on to its field: that is one press.
      (target.closest("label")?.control ??
      target.closest("a, button, summary, input") ??
      target)
    : null;

/** Whether a press so soon after the last one is meant: a second one, and not the other half of a double press. */
const isMeant = (
  before: Element | null | undefined,
  now: Element | null,
  after: number
) => {
  // The next page has its own "next" and "previous": who presses them quickly means to walk on.
  const way = now instanceof HTMLElement && now.dataset.way;
  if (way && before instanceof HTMLElement && before.dataset.way === way) {
    return true;
  }
  return (
    before === now &&
    // Two presses on text choose a word.
    (after >= SAME_BUTTON_MS ||
      !now?.matches("a, button, summary, [type=checkbox], [type=radio]"))
  );
};

/**
 * A press can take away what was pressed, or lay a sheet over it. The second half of a double click then lands on
 * something the student never chose, or takes back what the first half did, so it doesn't count.
 */
export function useSinglePress() {
  useEffect(() => {
    let last: { at: number; on: Element | null; x: number; y: number } | null =
      null;
    let isSecond = false;

    const stop = (event: Event) => {
      if (isSecond) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      isSecond =
        event.pointerType !== "mouse" &&
        last !== null &&
        !isMeant(
          last.on,
          findPressed(event.target),
          event.timeStamp - last.at
        ) &&
        event.timeStamp - last.at < SAME_PRESS_MS &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) <
          SAME_PLACE_PX;
      stop(event);
    };
    const onMouseDown = (event: MouseEvent) => {
      isSecond ||=
        event.detail > 1 &&
        !isMeant(
          last?.on,
          findPressed(event.target),
          event.timeStamp - (last?.at ?? 0)
        );
      stop(event);
    };
    const onClick = (event: MouseEvent) => {
      // A key gives a click too, without a press before it.
      if (event.detail === 0) {
        return;
      }
      if (!isSecond) {
        last = {
          at: event.timeStamp,
          on: findPressed(event.target),
          x: event.clientX,
          y: event.clientY,
        };
      }
      stop(event);
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);
}
