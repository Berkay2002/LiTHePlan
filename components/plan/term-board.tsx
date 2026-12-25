import type { CSSProperties, ReactNode } from "react";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { countsInDegree } from "@/lib/profile-evaluation";
import type { Course } from "@/types/course";
import {
  describeCredits,
  describeTime,
  isHalfHere,
  joinRows,
  layoutTerm,
  type Place,
  placeKey,
} from "./places";
import { usePlan } from "./plan-provider";

export const levelOf = (course: Course) =>
  course.level === "avancerad nivå" ? "solid" : "open";

export function PieceText({
  course,
  isHalf = false,
  spoken,
}: {
  course: Course;
  isHalf?: boolean;
  /** What the eye sees from the piece's place and filling. */
  spoken: string;
}) {
  return (
    <>
      <span className="piece-code">{course.id}</span>{" "}
      <span className="piece-credits">
        {describeCredits(course, isHalf)}
        {countsInDegree(course) ? "" : ", doesn’t count"}
      </span>{" "}
      <span className="piece-name">{course.name}</span>
      <span className="sr-only">, {spoken}</span>
    </>
  );
}

/** A term as eight places: solid courses, outlined courses, and gaps that say how many courses fit. */
export function TermBoard({
  children,
  className = "",
  counts,
  courses,
  inert,
  onCourse,
  onPlace,
  selected,
  term,
}: {
  /** The names of periods and blocks, on the grid's own lines (p1, p2, b1 to b4). */
  children?: ReactNode;
  className?: string;
  /** Null while the course list is on its way. */
  counts: ReadonlyMap<string, number> | null;
  courses: Course[];
  inert?: boolean;
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  selected?: Place | null;
  term: MasterProgramTerm;
}): ReactNode {
  const { termNumber } = usePlan();
  const { clashes, gaps, pieces, steps } = layoutTerm(courses, term);
  const selectedKey = selected && placeKey(selected);

  const places = [
    ...gaps.map(({ block, period }) => {
      const place = { block, period, term };
      const key = placeKey(place);
      const count = counts?.get(key) ?? 0;
      return {
        block,
        node: (
          <button
            aria-label={`${counts ? `${count} fit in` : "Open:"} term ${termNumber(term)}, period ${period}, block ${block}`}
            aria-pressed={
              selected === undefined ? undefined : selectedKey === key
            }
            className="gap"
            data-none={counts && count === 0 ? "" : undefined}
            key={key}
            onClick={() => onPlace(place)}
            style={{ gridColumn: `p${period}`, gridRow: `b${block}` }}
            type="button"
          >
            {counts ? (
              <>
                <span className="gap-count">{count}</span>{" "}
                <span className="gap-word">fit</span>
              </>
            ) : null}
          </button>
        ),
        period,
      };
    }),
    ...joinRows(pieces).map(({ block, course, rows, span, startsIn }) => ({
      block,
      node: (
        <button
          className={`piece piece-${levelOf(course)}`}
          data-piece={course.id}
          key={`${course.id}-${startsIn}-${block}`}
          onClick={() => onCourse(course)}
          style={{
            gridColumn: `p${startsIn} / span ${span}`,
            gridRow: `b${block} / span ${rows}`,
          }}
          type="button"
        >
          <PieceText
            course={course}
            isHalf={span === 1 && isHalfHere(course, term)}
            spoken={`${course.level}, ${describeTime(course, term)}`}
          />
        </button>
      ),
      period: startsIn,
    })),
    ...clashes.map(({ block, courses: rivals, period, together }) => ({
      block,
      node: (
        <div
          className={together ? "clash together" : "clash"}
          key={`${period}-${block}`}
          style={{ gridColumn: `p${period}`, gridRow: `b${block}` }}
        >
          {rivals.map((course) => (
            <button
              className={`piece piece-${levelOf(course)}`}
              data-piece={course.id}
              key={course.id}
              onClick={() => onCourse(course)}
              type="button"
            >
              <PieceText
                course={course}
                isHalf={isHalfHere(course, term)}
                spoken={`${together ? "shares" : "clashes in"} period ${period}, block ${block}`}
              />
            </button>
          ))}
        </div>
      ),
      period,
    })),
  ].sort((a, b) => a.period - b.period || a.block - b.block);

  return (
    <div className={`board ${className}`} inert={inert}>
      {children}
      {steps.map(({ course, from, to }, index) => (
        <span
          aria-hidden="true"
          className={`step step-${levelOf(course)}`}
          data-turn={from < to ? "down" : "up"}
          key={course.id}
          style={
            {
              "--lane": `${((index + 1) / (steps.length + 1)) * 100}%`,
              gridRow: `b${Math.min(from, to)} / b${Math.max(from, to) + 1}`,
            } as CSSProperties
          }
        />
      ))}
      {places.map(({ node }) => node)}
    </div>
  );
}
