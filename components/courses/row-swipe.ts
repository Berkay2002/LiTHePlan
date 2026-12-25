/** The phone's own swipe back begins at the edge of the screen. */
const EDGE = 28;
/** Before this it can still become a scroll. */
const SLOP = 10;
/** So far, and letting go marks the course. */
const FAR = 72;
const MOST = 128;
const BACK = {
  duration: 220,
  easing: "cubic-bezier(0.23, 1, 0.32, 1)",
} as const;

/** A course pulled to the left is marked "Maybe", or not any more. The sheet has a button for the same. */
export function followRows(
  list: HTMLElement,
  onMark: (id: string) => void
): () => void {
  let pulled: { id: number; row: HTMLElement; x: number; y: number } | null =
    null;
  let far = 0;

  const letGo = () => {
    if (pulled && far > 0) {
      const { row } = pulled;
      const from = row.style.transform;
      row.style.transform = "";
      const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      row
        .animate([{ transform: from }, { transform: "none" }], {
          ...BACK,
          duration: isCalm ? 0 : BACK.duration,
        })
        .finished.catch(() => undefined)
        .then(() => {
          delete row.dataset.pull;
          delete row.dataset.far;
        });
    }
    pulled = null;
    far = 0;
  };

  const onDown = (event: PointerEvent) => {
    const { clientX: x, clientY: y, isPrimary, pointerId: id } = event;
    const row = (event.target as Element).closest<HTMLElement>(".row");
    letGo();
    if (
      isPrimary &&
      event.pointerType === "touch" &&
      row &&
      row.dataset.planned === undefined &&
      x > EDGE &&
      x < window.innerWidth - EDGE
    ) {
      pulled = { id, row, x, y };
    }
  };

  const onMove = ({ clientX, clientY, pointerId }: PointerEvent) => {
    if (pointerId !== pulled?.id) {
      return;
    }
    const { row, x, y } = pulled;
    const left = x - clientX;
    if (far === 0) {
      if (Math.abs(clientY - y) > SLOP || left < -SLOP) {
        pulled = null;
      }
      if (left < SLOP) {
        return;
      }
      row.dataset.pull = row.dataset.maybe === undefined ? "Maybe" : "Unmark";
    }
    far = Math.min(MOST, Math.max(1, left - SLOP));
    row.toggleAttribute("data-far", far > FAR);
    row.style.transform = `translateX(${-far}px)`;
  };

  const onUp = ({ pointerId }: PointerEvent) => {
    if (pointerId !== pulled?.id) {
      return;
    }
    const code = pulled.row.querySelector(".row-code")?.textContent;
    if (far > FAR && code) {
      onMark(code);
    }
    letGo();
  };

  list.addEventListener("pointerdown", onDown);
  list.addEventListener("pointermove", onMove);
  list.addEventListener("pointerup", onUp);
  list.addEventListener("pointercancel", letGo);
  return () => {
    list.removeEventListener("pointerdown", onDown);
    list.removeEventListener("pointermove", onMove);
    list.removeEventListener("pointerup", onUp);
    list.removeEventListener("pointercancel", letGo);
  };
}
