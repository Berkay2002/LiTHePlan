import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  courseAppearsInPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import {
  describeCredits,
  describeTime,
  isHalfHere,
  layoutTerm,
  type Place,
} from "./places";
import { levelOf, PieceText, TermBoard } from "./term-board";

/** A term large enough to read and press, with its periods and blocks named. */
export function LargeBoard({
  continuing = [],
  counts,
  courses,
  onCourse,
  onPlace,
  term,
}: {
  /** Courses from the term before that go on into this one. */
  continuing?: { course: Course; periods: StudyPeriod[] }[];
  counts: ReadonlyMap<string, number> | null;
  courses: Course[];
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  term: MasterProgramTerm;
}) {
  const { unplaced } = layoutTerm(courses, term);
  const columns = (periods: readonly StudyPeriod[]) => ({
    gridColumn: periods.length === 1 ? `p${periods[0]}` : "p1 / span 2",
  });
  return (
    <TermBoard
      className="large"
      counts={counts}
      courses={courses}
      onCourse={onCourse}
      onPlace={onPlace}
      term={term}
    >
      <span
        aria-hidden="true"
        className="large-label large-blocks"
        style={{ gridColumn: "blocks", gridRow: "names" }}
      >
        Block
      </span>
      {STUDY_PERIODS.map((period) => (
        <span
          aria-hidden="true"
          className="large-label"
          key={period}
          style={{ gridColumn: `p${period}`, gridRow: "names" }}
        >
          Period {period}
        </span>
      ))}
      {STUDY_BLOCKS.map((block) => (
        <span
          aria-hidden="true"
          className="large-label large-blocks large-block"
          key={block}
          style={{ gridColumn: "blocks", gridRow: `b${block}` }}
        >
          {block}
        </span>
      ))}
      {unplaced.length + continuing.length > 0 ? (
        <div className="large-unplaced">
          {unplaced.map((course) => (
            <button
              className={`piece piece-${levelOf(course)}`}
              data-piece={course.id}
              key={course.id}
              onClick={() => onCourse(course)}
              style={columns(
                STUDY_PERIODS.filter((period) =>
                  courseAppearsInPeriod(course, period, term)
                )
              )}
              type="button"
            >
              <PieceText
                course={course}
                isHalf={isHalfHere(course, term)}
                spoken={`${course.level}, ${describeTime(course, term)}`}
              />
              <span className="piece-note">No set block</span>
            </button>
          ))}
          {continuing.map(({ course, periods }) => (
            <p key={course.id} style={columns(periods)}>
              {course.id} continues here from the term before,{" "}
              {describeCredits(course, true)}.
            </p>
          ))}
        </div>
      ) : null}
    </TermBoard>
  );
}
