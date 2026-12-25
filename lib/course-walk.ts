import { useSyncExternalStore } from "react";

/** The list a course was opened from, written by the page with the list, for this tab only. */
export const WALK_STORAGE_KEY = "course_walk";

export interface CourseWalk {
  /** Path and query of the list. */
  from: string;
  ids: string[];
  /** What the list shows: "Term 7, Machine learning". */
  label: string;
}

/** Null for anything that isn't a walk: the browser's storage can hold what an earlier version left there. */
export function readWalk(text: string | null): CourseWalk | null {
  try {
    const walk = JSON.parse(text ?? "null") as Partial<CourseWalk> | null;
    return walk &&
      typeof walk.from === "string" &&
      // A path on this site, and never another one: "//evil.example" is an address too
      /^\/(?!\/)/.test(walk.from) &&
      typeof walk.label === "string" &&
      Array.isArray(walk.ids) &&
      walk.ids.every((id) => typeof id === "string")
      ? { from: walk.from, ids: walk.ids, label: walk.label }
      : null;
  } catch {
    return null;
  }
}

/** Called by the page with the list, just before one of its courses opens. */
export function startWalk(ids: string[], label: string) {
  const { pathname, search } = window.location;
  const started: CourseWalk = {
    from: pathname + search,
    ids: [...new Set(ids)],
    label,
  };
  try {
    window.sessionStorage.setItem(WALK_STORAGE_KEY, JSON.stringify(started));
  } catch {
    // The course opens all the same, without its neighbours
  }
}

export interface Step {
  /** Counted from 1. */
  at: number;
  next: string | null;
  previous: string | null;
}

/** Where a course stands in the walk, or null when it isn't on it. */
export function stepOf({ ids }: CourseWalk, id: string): Step | null {
  const index = ids.indexOf(id);
  return index < 0 || ids.length < 2
    ? null
    : {
        at: index + 1,
        next: ids[index + 1] ?? null,
        previous: ids[index - 1] ?? null,
      };
}

let text: string | null = null;
let walk: CourseWalk | null = null;

const getWalk = () => {
  let now: string | null = null;
  try {
    now = window.sessionStorage.getItem(WALK_STORAGE_KEY);
  } catch {
    // Without storage there is no list to walk in
  }
  if (now !== text) {
    text = now;
    walk = readWalk(now);
  }
  return walk;
};

/** Written by another page before this one opens, so there is nothing to listen for. */
const subscribe = () => () => undefined;

export const useWalk = () =>
  useSyncExternalStore(subscribe, getWalk, () => null);
