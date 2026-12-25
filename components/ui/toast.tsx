"use client";

import { XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

interface Message {
  action?: { label: string; onClick: () => void };
  id: number;
  /** Only for screen readers: the page itself already shows what happened. */
  isQuiet: boolean;
  text: string;
}

const STAYS_FOR_MS = 8000;
const QUIET_FOR_MS = 500;

let current: Message | null = null;
let count = 0;
let quietUntil = 0;
const listeners = new Set<() => void>();

const show = (message: Message | null) => {
  current = message;
  for (const listener of listeners) {
    listener();
  }
};

/** Says what just happened, at the top of the window, with a way back when there is one. A new message replaces the last. */
export const showToast = (
  text: string,
  {
    action,
    isAlwaysSeen = false,
  }: { action?: Message["action"]; isAlwaysSeen?: boolean } = {}
) => {
  count += 1;
  show({
    action,
    id: count,
    isQuiet: !isAlwaysSeen && Date.now() < quietUntil,
    text,
  });
};

/** Call just before a change whose result is seen where it was pressed: the next message is then only read out. */
export const keepQuiet = () => {
  quietUntil = Date.now() + QUIET_FOR_MS;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The place for messages: at the top of the window, instead of what stands there. */
export function Toaster() {
  const message = useSyncExternalStore(
    subscribe,
    () => current,
    () => null
  );
  const bar = useRef<HTMLDivElement>(null);
  const isSeen = message !== null && !message.isQuiet;

  useEffect(() => {
    if (!message) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    // It doesn't go away under the pointer, while its button has the focus, or behind a sheet that hides it (ui.css).
    const leave = () => {
      timer = setTimeout(() => {
        if (
          bar.current?.matches(":hover, :focus-within") ||
          document.querySelector(".sheet[data-open]")
        ) {
          leave();
        } else {
          show(null);
        }
      }, STAYS_FOR_MS);
    };
    leave();
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <div
      className="toast"
      data-open={isSeen ? "" : undefined}
      ref={bar}
      role="status"
    >
      {message ? (
        <div className="wrap toast-content" key={message.id}>
          <p>{message.text}</p>
          {isSeen && message.action ? (
            <button
              className="toast-action"
              onClick={() => {
                const undo = message.action?.onClick;
                show(null);
                undo?.();
              }}
              type="button"
            >
              {message.action.label}
            </button>
          ) : null}
          {isSeen ? (
            <button
              aria-label="Close the message"
              className="icon-button"
              onClick={() => show(null)}
              type="button"
            >
              <XIcon size={20} weight="bold" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
