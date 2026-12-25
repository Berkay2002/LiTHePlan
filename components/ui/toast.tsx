"use client";

import { Toaster as Base, toast } from "sonner";

/** Says what just happened, with a way back when there is one. A new message replaces the last. */
export const showToast = (
  text: string,
  options: {
    action?: { label: string; onClick: () => void };
    duration?: number;
  } = {}
) => toast(text, { id: "message", ...options });

export function Toaster() {
  return (
    <Base
      position="bottom-center"
      toastOptions={{
        classNames: {
          actionButton: "toast-action",
          content: "toast-content",
          toast: "toast",
        },
        unstyled: true,
      }}
    />
  );
}
