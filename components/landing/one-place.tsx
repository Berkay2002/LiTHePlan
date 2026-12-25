"use client";

import { PlusIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import type { Candidate } from "./example";
import { ONE_PLACE, useExample } from "./example-plan";

const keyOf = (term: number, period: number, block: number) =>
  `${term}-${period}-${block}`;

/** What stands beside the place in the plan: a course, or another open place to look into. */
function Neighbour({
  at,
  side,
  wide = false,
}: {
  at: string;
  side: string;
  /** A course through both periods is one piece. */
  wide?: boolean;
}) {
  const { courseIn, fitting, show } = useExample();
  const course = courseIn(at);
  if (course) {
    return (
      <p
        className="one-near"
        data-basic={course.isBasic ? "" : undefined}
        data-side={side}
        data-wide={wide ? "" : undefined}
      >
        <b className="code">{course.id}</b> <span>{course.name}</span>
      </p>
    );
  }
  const count = fitting(at).length;
  const [term, period, block] = at.split("-");
  return (
    <button
      className="one-near one-near-open"
      data-side={side}
      onClick={() => show(at)}
      type="button"
    >
      <span>
        {count} <small>fit</small>{" "}
        <span className="sr-only">
          in term {term}, period {period}, block {block}
        </span>
      </span>
    </button>
  );
}

/** The example plan so close that one place fills the window: what fits there, and a course that goes in. */
export function OnePlace({ programme }: { programme: string }) {
  const { add, courseIn, fitting, remove, shown } = useExample();
  const { block, key, period, term } = shown;
  const inPlace = courseIn(key) as Candidate | undefined;
  const courses = fitting(key);
  const beside = period === 1 ? 2 : 1;
  const next = block === 4 ? 3 : block + 1;

  const below = keyOf(term, period, next);
  const corner = keyOf(term, beside, next);
  const isWide =
    courseIn(below) !== undefined &&
    courseIn(below)?.id === courseIn(corner)?.id;

  /** The button that was pressed is gone: the one that takes it back gets the focus. */
  const wasPressed = useRef<string | null>(null);
  const place = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only after the course has gone in or out
  useEffect(() => {
    const button = wasPressed.current
      ? place.current?.querySelector<HTMLElement>(
          `[data-press="${wasPressed.current}"]`
        )
      : null;
    // A press as the page wakes up comes before the first effect: then the button isn't there yet.
    if (button) {
      button.focus({ preventScroll: true });
      wasPressed.current = null;
    }
  }, [inPlace]);

  return (
    <section
      className="one"
      data-above={block === 4 ? "" : undefined}
      id={ONE_PLACE}
    >
      <div className="one-plan" data-period={period}>
        <div
          className="one-place"
          data-full={inPlace ? "" : undefined}
          ref={place}
        >
          <div className="one-open" inert={Boolean(inPlace)}>
            <h2 tabIndex={-1}>
              <b>{courses.length}</b> fit
              <span>
                {" "}
                term {term}, period {period}, block {block}
              </span>
            </h2>
            <ul>
              {courses.map((course) => (
                <li key={course.key}>
                  <a href={`/course/${course.id}`}>
                    <b className="code">{course.id}</b>{" "}
                    <span>{course.name}</span>
                  </a>
                  <button
                    aria-label={`Add ${course.id} to the example plan`}
                    data-press={course.key}
                    onClick={() => {
                      wasPressed.current = "out";
                      add(course);
                    }}
                    type="button"
                  >
                    <PlusIcon aria-hidden="true" size={26} weight="bold" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {inPlace ? (
            <div
              className="one-in"
              data-basic={inPlace.isBasic ? "" : undefined}
              key={inPlace.key}
            >
              <b className="code">{inPlace.id}</b>
              <p>{inPlace.name}</p>
              <button
                className="button"
                data-press="out"
                onClick={() => {
                  wasPressed.current = inPlace.key;
                  remove(inPlace);
                }}
                type="button"
              >
                Remove <span className="sr-only">{inPlace.id}</span>
              </button>
            </div>
          ) : null}
        </div>
        <Neighbour at={keyOf(term, beside, block)} side="beside" />
        <Neighbour at={below} side="next" wide={isWide} />
        {isWide ? null : <Neighbour at={corner} side="corner" />}
      </div>
      <p className="wrap one-note">
        An example plan, in {programme}. Try what you like.
      </p>
    </section>
  );
}
