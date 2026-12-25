"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { type CourseWalk, stepOf, useWalk } from "@/lib/course-walk";
import { usePlan } from "../plan/plan-provider";
import { followSwipe } from "./swipe";
import "./walk.css";

/** Keeps the room for the bar, and for what the plan has with the course, when a page is loaded anew: what is in the browser is only known after the first paint. */
const SCRIPT = `try{if(/"id":/.test(localStorage.getItem("student_profile")))document.documentElement.dataset.with="";const w=JSON.parse(sessionStorage.getItem("course_walk"));if(w&&w.ids.length>1&&w.ids.includes(location.pathname.split("/").pop()))document.documentElement.dataset.walk=""}catch(e){}`;

export function EarlyWalk() {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before the first paint
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      suppressHydrationWarning
      // As in EarlyPlan: a page opened from another one has its walk at once
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    />
  );
}

const hrefOf = (id: string) => `/course/${id}`;

/** The browser's own list of steps in this tab. Typed here because TypeScript doesn't know it yet, and older browsers don't have it. */
interface Steps {
  currentEntry: { index: number } | null;
  entries: () => { key: string; url: string | null }[];
  traverseTo: (key: string) => void;
}

/** Back to the list as it was left, at the same place in it, where the browser can tell which step that was. */
function goBack(from: string): boolean {
  const { navigation } = window as Window & { navigation?: Steps };
  // "#term-7" is for a page loaded anew: the step itself knows how far down it was
  const [list] = new URL(from, window.location.href).href.split("#");
  const entry = navigation
    ?.entries()
    .slice(0, navigation.currentEntry?.index)
    .findLast(({ url }) => url?.split("#")[0] === list);
  if (!(navigation && entry)) {
    return false;
  }
  navigation.traverseTo(entry.key);
  return true;
}

const TYPING = "input, textarea, select, [contenteditable], [role=dialog] *";

/** The course before and after this one in the list it was opened from, by press, key and swipe, and the way back. */
export function Walk({ id }: { id: string }) {
  const walk = useWalk();
  const step = walk && stepOf(walk, id);
  const router = useRouter();
  const bar = useRef<HTMLElement>(null);
  const next = step?.next;
  const previous = step?.previous;

  useEffect(() => {
    // The bar has the room now
    delete document.documentElement.dataset.walk;
  }, []);

  useEffect(() => {
    if (!(next || previous)) {
      return;
    }
    // In place of this page: "back" in the browser is the list, however far one has walked
    const go = (to: string | null | undefined) => {
      // The page that was just left still listens for a moment: its key press belongs to the new one
      if (to && window.location.pathname === hrefOf(id)) {
        router.replace(hrefOf(to));
      }
    };
    const onKey = (event: KeyboardEvent) => {
      const { altKey, ctrlKey, defaultPrevented, key, metaKey, shiftKey } =
        event;
      const isElsewhere =
        defaultPrevented ||
        altKey ||
        ctrlKey ||
        metaKey ||
        shiftKey ||
        (event.target as Element).matches(TYPING) ||
        document.querySelector("[role=dialog]");
      if (isElsewhere) {
        return;
      }
      if (key === "ArrowRight") {
        go(next);
      } else if (key === "ArrowLeft") {
        go(previous);
      }
    };
    window.addEventListener("keydown", onKey);
    const page = bar.current?.closest("article");
    const stop = page
      ? followSwipe(page, {
          onSwipe: (way) => go(way === "next" ? next : previous),
          ways: { next: Boolean(next), previous: Boolean(previous) },
        })
      : undefined;
    return () => {
      window.removeEventListener("keydown", onKey);
      stop?.();
    };
  }, [id, next, previous, router]);

  return (
    <nav aria-label="In the list you came from" className="walk" ref={bar}>
      {walk && step ? (
        <>
          <Way id={step.previous} way="previous" />
          <Link
            className="walk-list"
            href={walk.from}
            onNavigate={(event) => {
              if (goBack(walk.from)) {
                event.preventDefault();
              }
            }}
          >
            <span>{walk.label}</span>
            <small>
              {step.at} of {walk.ids.length}
            </small>
          </Link>
          <Way id={step.next} way="next" />
        </>
      ) : null}
    </nav>
  );
}

function Way({ id, way }: { id: string | null; way: "next" | "previous" }) {
  const name = usePlan().courses?.get(id ?? "")?.name;
  if (!id) {
    return <span />;
  }
  const isNext = way === "next";
  return (
    <Link
      aria-keyshortcuts={isNext ? "ArrowRight" : "ArrowLeft"}
      aria-label={`${isNext ? "Next" : "Previous"}: ${id}${name ? ` ${name}` : ""}`}
      className="walk-way"
      data-way={way}
      href={hrefOf(id)}
      replace
    >
      {isNext ? null : <CaretLeftIcon aria-hidden size={18} weight="bold" />}
      <span>
        <b>{id}</b> {name ? <span className="walk-name">{name}</span> : null}
      </span>
      {isNext ? <CaretRightIcon aria-hidden size={18} weight="bold" /> : null}
    </Link>
  );
}

/** Who has read a page to its end goes on from there. */
export function WalkOn({ id }: { id: string }) {
  const walk: CourseWalk | null = useWalk();
  const next = walk && stepOf(walk, id)?.next;
  const name = usePlan().courses?.get(next ?? "")?.name;
  return next ? (
    <Link className="walk-on" href={hrefOf(next)} replace>
      <span>Next in {walk.label}</span>
      <b>{next}</b> {name}
    </Link>
  ) : null;
}
