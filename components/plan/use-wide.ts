import { useSyncExternalStore } from "react";

export const useMedia = (query: string) =>
  useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => false
  );

/** From this width every place in the plan is large enough to press. */
export const useIsWide = () => useMedia("(min-width: 64rem)");

/** From this width a term is drawn as its board of 2 periods x 4 blocks; below it is a list. */
export const useHasBoard = () => useMedia("(min-width: 44rem)");
