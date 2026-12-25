"use client";

import Link from "next/link";
import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePlan } from "@/components/plan/plan-provider";
import {
  comesAfter,
  countAfter,
  endOf,
  type LaterCourse,
  lastStart,
  sayAfter,
  sayGiven,
  termAt,
} from "@/lib/course-after";
import { listWays } from "@/lib/course-page";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { offeringsFor } from "@/lib/programme-offerings";
import { STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { ListedCourse } from "@/types/course";
import "./course-part.css";
import "./course-after.css";

/**
 * The courses that build on this one, at the time they are given, and this one's own piece among them. Take it later and
 * the piece moves down past them: what stands above it is over before the course is done.
 */
export function CourseAfter({
  children,
  course,
  isMasterOnly,
  later,
  source,
  terms,
}: {
  /** What to know before it, which stands first in time. */
  children: ReactNode;
  course: ListedCourse;
  isMasterOnly: boolean;
  later: LaterCourse[];
  /** Where the university says that they build on it. */
  source: ReactNode;
  terms: Record<MasterProgramTerm, string>;
}) {
  const { programme, termNumber, termOf } = usePlan();
  const numberOf = (term: MasterProgramTerm) =>
    isMasterOnly && !programme ? term - 6 : termNumber(term);
  // Each term once: a course given twice in a term counts where it ends first
  const places = [
    ...new Map(
      listWays(course)
        .map(({ offering, term }) => ({
          end: endOf(offering),
          periods: STUDY_PERIODS.filter((period) => offering.periods[period]),
          term,
        }))
        .sort((a, b) => b.end - a.end)
        .map((place) => [place.term, place])
    ).values(),
  ].sort((a, b) => a.end - b.end);
  const planned = termOf(course.id);
  const own = offeringsFor(course, programme)[0]?.term;
  const [choice, setChoice] = useState<{
    /** Where the plan had it then: moved in the plan, the plan decides again. */
    planned: MasterProgramTerm | null;
    term: MasterProgramTerm;
  } | null>(null);
  const wanted = choice?.planned === planned ? choice.term : planned;
  const here = places.find(({ term }) => term === (wanted ?? own)) ?? places[0];

  const count = countAfter(later, here.end);

  const piece = useRef<HTMLElement>(null);
  const from = useRef<DOMRect | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: it moves when the term does
  useLayoutEffect(() => {
    const start = from.current;
    from.current = null;
    if (
      !(start && piece.current) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const to = piece.current.getBoundingClientRect();
    piece.current.animate(
      [
        {
          transform: `translate(${start.x - to.x}px, ${start.y - to.y}px)`,
        },
        { transform: "none" },
      ],
      { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, [here.term]);

  const moments = [
    ...places.map(({ term }) => term),
    ...later.map((one) => termAt(lastStart(one))),
  ];
  const shown = ([7, 8, 9] as const).filter((term) => moments.includes(term));
  return (
    <section className="course-part after" id="after">
      <h2>
        {later.length === 1
          ? "One course builds on it"
          : `${later.length} courses build on it`}
        {places.length === 1 && count < later.length ? (
          <span>, {sayGiven(count, later.length)}</span>
        ) : null}
      </h2>
      {places.length > 1 ? (
        <p className="after-say">
          Take it in{" "}
          <span className="after-terms-choice">
            {places.map(({ term }) => (
              <button
                aria-pressed={term === here.term}
                key={term}
                onClick={() => {
                  from.current = piece.current?.getBoundingClientRect() ?? null;
                  setChoice({ planned, term });
                }}
                type="button"
              >
                term {numberOf(term)}
              </button>
            ))}
          </span>
          <span aria-live="polite">
            {" and "}
            <b>{sayAfter(count, later.length)}</b>
          </span>
        </p>
      ) : null}
      <ol className="after-terms">
        <li>{children}</li>
        {shown.map((term) => {
          const place = places.find((one) => one.term === term);
          const inTerm = later.filter((one) => termAt(lastStart(one)) === term);
          const isHere = here.term === term;
          const over = inTerm.filter((one) => !comesAfter(one, here.end));
          return (
            <li key={term}>
              <h3>
                Term {numberOf(term)} <span>{terms[term]}</span>
              </h3>
              <ul>
                {inTerm
                  .filter((one) => !place || lastStart(one) <= place.end)
                  .map((one) => (
                    <Name key={one.id} later={one} over={over.includes(one)} />
                  ))}
                {place && isHere ? (
                  <li className="after-place">
                    {STUDY_PERIODS.map((period) => (
                      <span key={period} style={{ gridColumn: period }} />
                    ))}
                    <b
                      className={`after-piece time-slab-${course.level === "avancerad nivå" ? "solid" : "open"}`}
                      ref={piece}
                      style={{
                        gridColumn: `${place.periods[0]} / span ${place.periods.length}`,
                      }}
                    >
                      {course.id}
                    </b>
                  </li>
                ) : null}
                {place && !isHere ? (
                  <li className="after-place after-also">
                    {course.id} is given here too
                  </li>
                ) : null}
                {place
                  ? inTerm
                      .filter((one) => lastStart(one) > place.end)
                      .map((one) => (
                        <Name
                          key={one.id}
                          later={one}
                          over={over.includes(one)}
                        />
                      ))
                  : null}
              </ul>
            </li>
          );
        })}
      </ol>
      {source}
    </section>
  );
}

function Name({ later, over }: { later: LaterCourse; over: boolean }) {
  const { termNumber, termOf } = usePlan();
  const inTerm = termOf(later.id);
  return (
    <li
      className="after-name"
      data-over={over ? "" : undefined}
      style={{ "--at": lastStart(later) } as CSSProperties}
    >
      <Link href={`/course/${later.id}`} prefetch={false} title={later.id}>
        {later.name}
      </Link>
      {inTerm ? (
        <small>
          {" "}
          in your plan in term {termNumber(inTerm)}
          {over ? ", not after this" : null}
        </small>
      ) : null}
      {over && !inTerm ? <span className="sr-only">, not after it</span> : null}
    </li>
  );
}
