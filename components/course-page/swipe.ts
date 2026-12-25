type Way = "next" | "previous";

/** The phone's own swipe back begins at the edge of the screen. */
const EDGE = 28;
/** Before this it can still become a scroll. */
const SLOP = 10;
/** Pixels in a millisecond: a flick is enough, however short. */
const FLICK = 0.45;
const FAR = 0.35;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

const isScroller = (element: Element | null, page: Element): boolean =>
  element !== null &&
  element !== page &&
  (element.scrollWidth > element.clientWidth + 1 &&
  /auto|scroll/.test(getComputedStyle(element).overflowX)
    ? true
    : isScroller(element.parentElement, page));

/** Lets a finger push the page to the next or the previous one. The page follows it, and springs back when let go early. */
export function followSwipe(
  page: HTMLElement,
  { onSwipe, ways }: { onSwipe: (way: Way) => void; ways: Record<Way, boolean> }
): () => void {
  let start: { id: number; time: number; x: number; y: number } | null = null;
  let last = { time: 0, x: 0 };
  let speed = 0;
  let isHeld = false;

  const settle = (to: string, duration: number) => {
    const from = page.style.transform || "none";
    page.style.transform = to;
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return page.animate([{ transform: from }, { transform: to || "none" }], {
      duration: isCalm ? 0 : duration,
      easing: EASE,
    });
  };

  const onStart = ({ target, touches }: TouchEvent) => {
    const [{ clientX: x, clientY: y, identifier }] = touches;
    const time = performance.now();
    start =
      touches.length === 1 &&
      x > EDGE &&
      x < window.innerWidth - EDGE &&
      !isScroller(target as Element, page)
        ? { id: identifier, time, x, y }
        : null;
    last = { time, x };
    speed = 0;
    isHeld = false;
  };

  const onMove = (event: TouchEvent) => {
    if (!start) {
      return;
    }
    const [touch] = event.touches;
    if (event.touches.length > 1 || touch.identifier !== start.id) {
      onCancel();
      return;
    }
    const x = touch.clientX - start.x;
    const y = touch.clientY - start.y;
    if (!isHeld) {
      if (Math.max(Math.abs(x), Math.abs(y)) < SLOP) {
        return;
      }
      if (Math.abs(x) < 1.5 * Math.abs(y) || !event.cancelable) {
        start = null;
        return;
      }
      isHeld = true;
    }
    event.preventDefault();
    const time = performance.now();
    if (time > last.time) {
      speed = (touch.clientX - last.x) / (time - last.time);
      last = { time, x: touch.clientX };
    }
    // Where there is nothing more, it gives only a little
    const isOpen = ways[x < 0 ? "next" : "previous"];
    page.style.transform = `translateX(${isOpen ? x : x * 0.18}px)`;
  };

  const onEnd = ({ changedTouches }: TouchEvent) => {
    if (!(start && isHeld)) {
      start = null;
      return;
    }
    const x = changedTouches[0].clientX - start.x;
    start = null;
    const way = x < 0 ? "next" : "previous";
    const isFlick =
      Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(x);
    if (ways[way] && (isFlick || Math.abs(x) > window.innerWidth * FAR)) {
      settle(`translateX(${Math.sign(x) * window.innerWidth}px)`, 180);
      onSwipe(way);
      return;
    }
    settle("", 220);
  };

  const onCancel = () => {
    if (isHeld) {
      settle("", 220);
    }
    start = null;
    isHeld = false;
  };

  page.addEventListener("touchstart", onStart, { passive: true });
  page.addEventListener("touchmove", onMove, { passive: false });
  page.addEventListener("touchend", onEnd);
  page.addEventListener("touchcancel", onCancel);
  return () => {
    page.removeEventListener("touchstart", onStart);
    page.removeEventListener("touchmove", onMove);
    page.removeEventListener("touchend", onEnd);
    page.removeEventListener("touchcancel", onCancel);
  };
}
