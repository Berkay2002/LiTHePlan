import type { ReactNode } from "react";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { describeTime, layoutTerm, type Place, placeKey } from "./places";

const levelOf = (course: Course) =>
  course.level === "avancerad nivå" ? "solid" : "open";

function PieceText({ course }: { course: Course }) {
  return (
    <>
      <span className="piece-code">{course.id}</span>
      <span className="piece-name">{course.name}</span>
    </>
  );
}

/** A term as eight places: solid courses, outlined courses, and gaps that say how many courses fit. */
export function TermBoard({
  counts,
  courses,
  inert,
  onCourse,
  onPlace,
  selected,
  term,
}: {
  /** Null while the course list is on its way. */
  counts: ReadonlyMap<string, number> | null;
  courses: Course[];
  inert?: boolean;
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  selected?: Place | null;
  term: MasterProgramTerm;
}): ReactNode {
  const { clashes, gaps, pieces, steps } = layoutTerm(courses, term);
  const stepping = new Set(steps.map(({ course }) => course.id));
  const selectedKey = selected && placeKey(selected);

  return (
    <div className="board" inert={inert}>
      {gaps.map(({ block, period }) => {
        const place = { block, period, term };
        const key = placeKey(place);
        const count = counts?.get(key) ?? 0;
        return (
          <button
            aria-label={`Term ${term}, period ${period}, block ${block} is open: ${count} courses fit`}
            aria-pressed={selectedKey === key}
            className="gap"
            key={key}
            onClick={() => onPlace(place)}
            style={{ gridColumn: period, gridRow: block }}
            type="button"
          >
            {counts ? (
              <>
                <span className="gap-count">{count}</span>
                <span className="gap-word">fit</span>
              </>
            ) : null}
          </button>
        );
      })}
      {steps.map(({ course, from, to }) => (
        <span
          aria-hidden="true"
          className={`step step-${levelOf(course)}`}
          key={course.id}
          style={{
            gridRow: `${Math.min(from, to)} / ${Math.max(from, to) + 1}`,
          }}
        />
      ))}
      {pieces.map(({ block, course, isContinued, span, startsIn }) => (
        <button
          aria-label={`${course.id} ${course.name}, ${course.level}, ${describeTime(course, term)}`}
          className={`piece piece-${levelOf(course)}`}
          data-continued={isContinued || undefined}
          data-piece={course.id}
          data-step={stepping.has(course.id) ? startsIn : undefined}
          key={`${course.id}-${startsIn}-${block}`}
          onClick={() => onCourse(course)}
          style={{ gridColumn: `${startsIn} / span ${span}`, gridRow: block }}
          type="button"
        >
          <PieceText course={course} />
        </button>
      ))}
      {clashes.map(({ block, courses: rivals, period }) => (
        <div
          className="clash"
          key={`${period}-${block}`}
          style={{ gridColumn: period, gridRow: block }}
        >
          {rivals.map((course) => (
            <button
              aria-label={`${course.id} ${course.name}, clashes in period ${period}, block ${block}`}
              className={`piece piece-${levelOf(course)}`}
              data-piece={course.id}
              key={course.id}
              onClick={() => onCourse(course)}
              type="button"
            >
              <PieceText course={course} />
            </button>
          ))}
          <span className="clash-word">Clash</span>
        </div>
      ))}
    </div>
  );
}
