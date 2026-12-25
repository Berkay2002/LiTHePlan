import { type ReactNode, ViewTransition } from "react";

/**
 * A course's piece that goes on to the next page: the one marked here flies to the one marked there. At most one on a
 * page. Browsers without view transitions change the page at once, and so does reduced motion.
 */
export function FlyingPiece({ children }: { children: ReactNode }) {
  return (
    <ViewTransition default="none" name="course-piece" share="course-piece">
      {children}
    </ViewTransition>
  );
}
