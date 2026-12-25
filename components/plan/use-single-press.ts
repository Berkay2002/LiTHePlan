import { useEffect } from "react";

/** For a finger. A mouse says itself what is a double click, by the student's own settings. */
const SAME_PRESS_MS = 500;
const SAME_PLACE_PX = 24;

const findPressed = (target: EventTarget | null) =>
  target instanceof Element
    ? // The browser passes a press on a label on to its field: that is one press.
      (target.closest("label")?.control ??
      target.closest("a, button, summary, input") ??
      target)
    : null;

/** The next page has its own "next" and "previous": who presses them quickly means to walk on. */
const isSame = (before: Element | null | undefined, now: Element | null) =>
  before === now ||
  (before instanceof HTMLElement &&
    now instanceof HTMLElement &&
    now.dataset.way !== undefined &&
    now.dataset.way === before.dataset.way);

/**
 * A press can take away what was pressed, or lay a sheet over it. The second half of a double click then lands on
 * something the student never chose, so it only counts on what the first one hit.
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
        !isSame(last.on, findPressed(event.target)) &&
        event.timeStamp - last.at < SAME_PRESS_MS &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) <
          SAME_PLACE_PX;
      stop(event);
    };
    const onMouseDown = (event: MouseEvent) => {
      isSecond ||=
        event.detail > 1 && !isSame(last?.on, findPressed(event.target));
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
