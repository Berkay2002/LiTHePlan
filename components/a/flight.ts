/** Where a course stood in the list when it was added, so that its piece can start from there. */
let launch: { id: string; rects: DOMRect[] } | null = null;

export function setLaunch(id: string, figure: Element | null | undefined) {
  const rects = [...(figure?.querySelectorAll("[data-mine]") ?? [])].map(
    (cell) => cell.getBoundingClientRect()
  );
  launch = rects.length > 0 ? { id, rects } : null;
}

/** Moves the new pieces from the list to their places in the plan. */
export function land(plan: Element, planned: (id: string) => boolean) {
  if (!(launch && planned(launch.id))) {
    return;
  }
  const { id, rects } = launch;
  launch = null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  for (const [index, piece] of [
    ...plan.querySelectorAll<HTMLElement>(`[data-piece="${id}"]`),
  ].entries()) {
    const from = rects[Math.min(index, rects.length - 1)];
    const to = piece.getBoundingClientRect();
    piece.animate(
      [
        {
          transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          transformOrigin: "0 0",
          zIndex: 1,
        },
        { transform: "none", transformOrigin: "0 0", zIndex: 1 },
      ],
      { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }
}
