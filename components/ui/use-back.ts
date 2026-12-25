import { useEffect, useEffectEvent } from "react";
import { openSheet } from "@/lib/sheet-history";

/** While `isOpen`, the browser's Back closes this and stays on the page. */
export function useBack(isOpen: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);
  useEffect(() => (isOpen ? openSheet(() => close()) : undefined), [isOpen]);
}
