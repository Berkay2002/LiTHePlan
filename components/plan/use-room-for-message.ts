import { useEffect } from "react";
import type { StudentProfile } from "@/types/profile";

/** As high as a message is on a computer. */
const ROOM = -64;

/**
 * A message lies at the top of the window. Where nothing of the page's own stays there, it would cut through a row of
 * the plan, so the page steps down by as much. When the message goes, nothing has to move back.
 */
export function useRoomForMessage(
  plan: StudentProfile | null,
  /** There is a message only for a change that can be taken back. */
  isNew: boolean
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `plan` is a new object for each change
  useEffect(() => {
    if (isNew && !document.querySelector(".toast[data-open]")) {
      window.scrollBy({ behavior: "smooth", top: ROOM });
    }
  }, [plan, isNew]);
}
