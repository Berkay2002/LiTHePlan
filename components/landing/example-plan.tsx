"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import type { Candidate, OpenPlace } from "./example";

export interface TakenPlace {
  id: string;
  isBasic: boolean;
  name: string;
}

interface ExampleValue {
  add: (course: Candidate) => void;
  /** What the visitor has put in, and what stood there from the start. */
  courseIn: (key: string) => Candidate | TakenPlace | undefined;
  /** What still fits there. */
  fitting: (key: string) => Candidate[];
  /** How many places are open now. */
  openCount: number;
  remove: (course: Candidate) => void;
  /** Looks into a place, and goes to where it is shown. */
  show: (key: string) => void;
  /** The place looked into. */
  shown: OpenPlace;
}

const ExampleContext = createContext<ExampleValue | null>(null);

export function useExample() {
  const value = useContext(ExampleContext);
  if (!value) {
    throw new Error("useExample must be used within an ExamplePlan");
  }
  return value;
}

/** "Abstract Algebra and 2 more": the shortest name, since a place is small. The end stays together, so that a line breaks before it. */
const nameSome = (courses: Candidate[]) => {
  const [first] = courses
    .map(({ name }) => name)
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  return courses.length > 1
    ? `${first} and\u00a0${courses.length - 1}\u00a0more`
    : first;
};

export const ONE_PLACE = "one-place";

/** The plan on this page: the visitor can try courses in it. It never touches their own. */
export function ExamplePlan({
  children,
  first,
  open,
  taken,
}: {
  children: ReactNode;
  first: string;
  open: OpenPlace[];
  taken: Record<string, TakenPlace>;
}) {
  const [added, setAdded] = useState<Candidate[]>([]);
  const [shownKey, setShownKey] = useState(first);

  const value = useMemo((): ExampleValue => {
    const addedTo = (key: string) =>
      added.find(({ places }) => places.includes(key));
    return {
      add: (course) => setAdded((before) => [...before, course]),
      courseIn: (key) => addedTo(key) ?? taken[key],
      fitting: (key) =>
        open
          .find((place) => place.key === key)
          ?.courses.filter(
            (course) =>
              !added.some(
                (other) =>
                  other.key === course.key || other.against.includes(course.key)
              )
          ) ?? [],
      openCount: open.filter(({ key }) => !addedTo(key)).length,
      remove: (course) =>
        setAdded((before) => before.filter(({ key }) => key !== course.key)),
      show(key) {
        setShownKey(key);
        const part = document.getElementById(ONE_PLACE);
        part?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        });
        part?.querySelector("h2")?.focus({ preventScroll: true });
      },
      shown: open.find((place) => place.key === shownKey) ?? open[0],
    };
  }, [added, open, shownKey, taken]);

  return (
    <ExampleContext.Provider value={value}>{children}</ExampleContext.Provider>
  );
}

/** An open place on the board. A press looks into it; before any script has run it leads to the one that is shown. */
export function BoardPlace({ place }: { place: OpenPlace }) {
  const { courseIn, fitting, show } = useExample();
  const { block, key, period, term } = place;
  const course = courseIn(key);
  const courses = fitting(key);
  const where = `term ${term}, period ${period}, block ${block}`;
  const onClick = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    // So that Back leads to the plan again
    window.history.pushState(null, "", `#${ONE_PLACE}`);
    show(key);
  };
  return course ? (
    <div
      className="landing-piece"
      data-basic={course.isBasic ? "" : undefined}
      data-period={period}
      style={{ gridColumn: period, gridRow: block }}
    >
      <a className="landing-top" href={`#${ONE_PLACE}`} onClick={onClick}>
        <b className="code">{course.id}</b> <span>{course.name}</span>
        <span className="sr-only">, {where}</span>
      </a>
    </div>
  ) : (
    <a
      className="landing-open"
      href={`#${ONE_PLACE}`}
      onClick={onClick}
      style={{ gridColumn: period, gridRow: block }}
    >
      <b>
        {courses.length} <small>fit</small>
      </b>{" "}
      <span className="sr-only">in {where}: </span>
      <span>{nameSome(courses)}</span>
    </a>
  );
}

export function OpenCount() {
  const { openCount } = useExample();
  if (openCount === 0) {
    return "Everything fits.";
  }
  return `Everything fits. ${openCount} ${openCount === 1 ? "place is" : "places are"} still open.`;
}
