import {
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import { layoutTerm, type Place } from "./places";
import { TermBoard } from "./term-board";

/** A term large enough to read and press, with its periods and blocks named. */
export function LargeBoard({
  counts,
  courses,
  onCourse,
  onPlace,
  term,
}: {
  counts: ReadonlyMap<string, number> | null;
  courses: Course[];
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  term: MasterProgramTerm;
}) {
  const { unplaced } = layoutTerm(courses, term);
  return (
    <div className="large">
      <div aria-hidden="true" className="large-periods">
        {STUDY_PERIODS.map((period) => (
          <span key={period}>Period {period}</span>
        ))}
      </div>
      <div aria-hidden="true" className="large-blocks">
        {STUDY_BLOCKS.map((block) => (
          <span key={block}>
            <span className="large-block-word">Block </span>
            {block}
          </span>
        ))}
      </div>
      <TermBoard
        counts={counts}
        courses={courses}
        onCourse={onCourse}
        onPlace={onPlace}
        term={term}
      />
      {unplaced.length > 0 ? (
        <div className="large-unplaced">
          {unplaced.map((course) => (
            <button
              className={`piece piece-${course.level === "grundnivå" ? "open" : "solid"}`}
              data-piece={course.id}
              key={course.id}
              onClick={() => onCourse(course)}
              type="button"
            >
              <span className="piece-code">{course.id}</span>
              <span className="piece-name">{course.name}, no set block</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
