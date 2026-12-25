import { useSyncExternalStore } from "react";

/** Courses the student hasn't decided on, newest last. Beside the plan, and never counted in it. */
export const MAYBE_STORAGE_KEY = "maybe_courses";
const MOST = 40;
const NOTHING: string[] = [];

/** What an earlier version, another tab or a hand has left there. */
export const readMaybe = (text: string | null): string[] => {
  try {
    const saved: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(saved)
      ? [...new Set(saved.filter((id) => typeof id === "string"))].slice(-MOST)
      : NOTHING;
  } catch {
    return NOTHING;
  }
};

/** With more than there is room for, the oldest gives way. */
export const toggleMaybe = (ids: string[], id: string): string[] =>
  ids.includes(id)
    ? ids.filter((other) => other !== id)
    : [...ids, id].slice(-MOST);

let current: string[] | null = null;
/** False when the browser refused the latest change: then what is saved is older than what is shown. */
let isSaved = true;
const listeners = new Set<() => void>();

const load = () => {
  try {
    if (isSaved) {
      current = readMaybe(window.localStorage.getItem(MAYBE_STORAGE_KEY));
    }
  } catch {
    // Without storage the list lives as long as the page.
  }
  current ??= NOTHING;
  return current;
};

const tell = () => {
  for (const listener of listeners) {
    listener();
  }
};

const onStorage = ({ key }: StorageEvent) => {
  if (key === MAYBE_STORAGE_KEY || key === null) {
    load();
    tell();
  }
};

const subscribe = (listener: () => void) => {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
    }
  };
};

const save = (ids: string[]) => {
  current = ids;
  try {
    window.localStorage.setItem(MAYBE_STORAGE_KEY, JSON.stringify(ids));
    isSaved = true;
  } catch {
    isSaved = false;
  }
  tell();
};

// Read anew: another tab can have changed it
const toggle = (id: string) => save(toggleMaybe(load(), id));

/** For somebody who clears their plan from a browser that others use too. */
export const forgetMaybe = () => save([]);

/** `ready` is false until the browser has read what is saved. */
export function useMaybe(): {
  has: (id: string) => boolean;
  ids: string[];
  ready: boolean;
  toggle: (id: string) => void;
} {
  const saved = useSyncExternalStore(
    subscribe,
    () => current ?? load(),
    () => null
  );
  const ids = saved ?? NOTHING;
  return {
    has: (id) => ids.includes(id),
    ids,
    ready: saved !== null,
    toggle,
  };
}
