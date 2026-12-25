import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 64rem)";

/** From this width every place in the plan is large enough to press. */
export const useIsWide = () =>
  useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(QUERY);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    () => window.matchMedia(QUERY).matches,
    () => false
  );
