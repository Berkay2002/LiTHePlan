"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useArrowKeys } from "@/components/plan/use-arrow-keys";

/**
 * Stops the story on the board, or tells it again. The story itself is CSS: it needs no script, and
 * `data-still` on the opening is the plan as it ends. The open places of the board are one stop for the Tab key.
 */
export function StoryButton() {
  const button = useRef<HTMLButtonElement>(null);
  const board = useRef<HTMLElement | null>(null);
  const [isMoving, setIsMoving] = useState(true);
  useArrowKeys(board, "a");

  const opening = useCallback(
    () => button.current?.closest<HTMLElement>(".landing-opening"),
    []
  );

  const waitForEnd = useCallback(async () => {
    const running = (opening()?.getAnimations({ subtree: true }) ?? []).filter(
      // The turn follows the scroll, not the clock
      ({ timeline }) => timeline === document.timeline
    );
    await Promise.allSettled(running.map(({ finished }) => finished));
    setIsMoving(
      opening()
        ?.getAnimations({ subtree: true })
        .some(
          ({ playState, timeline }) =>
            timeline === document.timeline && playState === "running"
        ) ?? false
    );
  }, [opening]);

  useEffect(() => {
    waitForEnd();
  }, [waitForEnd]);

  // The arrow keys can reach a term the camera has not come to yet: then go to where all three are seen.
  useEffect(() => {
    const element = board.current;
    const show = ({ target }: FocusEvent) => {
      const term = (target as Element).closest(".landing-term");
      const words = opening()?.querySelector(".landing-words");
      if (term && words && getComputedStyle(term).opacity !== "1") {
        window.scrollBy({
          behavior: "instant",
          top: words.getBoundingClientRect().bottom,
        });
      }
    };
    element?.addEventListener("focusin", show);
    return () => element?.removeEventListener("focusin", show);
  }, [opening]);

  return (
    <button
      className="landing-story"
      onClick={() => {
        const root = opening();
        if (!root) {
          return;
        }
        root.toggleAttribute("data-still", true);
        if (isMoving) {
          setIsMoving(false);
          return;
        }
        // Reading a size makes the browser see it still, so that it starts from the beginning
        root.getBoundingClientRect();
        root.toggleAttribute("data-still", false);
        setIsMoving(true);
        waitForEnd();
      }}
      ref={(element) => {
        button.current = element;
        board.current =
          element
            ?.closest(".landing-opening")
            ?.querySelector<HTMLElement>(".landing-board") ?? null;
      }}
      type="button"
    >
      {isMoving ? "Stop" : "Play again"}
    </button>
  );
}
