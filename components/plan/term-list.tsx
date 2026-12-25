import type { ClashIssue } from "@/lib/plan-checks";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { countsInDegree } from "@/lib/profile-evaluation";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import { ClashNote } from "./clash-note";
import { KeptRoom } from "./kept-room";
import {
  describeCredits,
  joinWords,
  listPeriod,
  type PeriodPiece,
  type Place,
  placeKey,
} from "./places";

function BlockWords({ blocks }: { blocks: StudyBlock[] }) {
  if (blocks.length === 0) {
    return "No set block";
  }
  if (blocks.length === STUDY_BLOCKS.length) {
    return "All blocks";
  }
  return (
    <>
      {blocks.length > 1 ? "Blocks" : "Block"} <b>{joinWords(blocks)}</b>
    </>
  );
}

function ListPiece({
  clashes,
  onCourse,
  piece: { blocks, course, isHalf },
}: {
  clashes: boolean;
  onCourse: (course: Course) => void;
  piece: PeriodPiece;
}) {
  return (
    <button
      className={`piece piece-${course.level === "grundnivå" ? "open" : "solid"}`}
      data-clash={clashes ? "" : undefined}
      data-piece={course.id}
      onClick={() => onCourse(course)}
      type="button"
    >
      <span className="list-name">{course.name}</span>
      <span className="list-facts">
        <span className="piece-code">{course.id}</span>{" "}
        <span className="whitespace-nowrap">
          {describeCredits(course, isHalf)}
        </span>
        {countsInDegree(course) ? "" : ", doesn’t count"}
      </span>
      <span className="list-block">
        <BlockWords blocks={blocks} />
      </span>
      <span className="sr-only">
        , {course.level}
        {clashes ? ", clashes" : ""}
      </span>
    </button>
  );
}

/**
 * A term as a phone shows it: for each period the taken courses at full size, and the open blocks
 * as numbers in the period's own heading. Heavy is taken, thin is open, as on the large board.
 */
export function TermList({
  clashes,
  continuing,
  counts,
  courses,
  onCourse,
  onPlace,
  term,
}: {
  clashes: ClashIssue[];
  /** Courses from the term before that go on into this one. */
  continuing: { course: Course; periods: StudyPeriod[] }[];
  counts: ReadonlyMap<string, number> | null;
  courses: Course[];
  onCourse: (course: Course) => void;
  onPlace: (place: Place) => void;
  term: MasterProgramTerm;
}) {
  return (
    <div className="term-list">
      {STUDY_PERIODS.map((period) => {
        const { groups, open } = listPeriod(courses, term, period);
        const here = continuing.filter(({ periods }) =>
          periods.includes(period)
        );
        return (
          <section aria-label={`Period ${period}`} key={period}>
            <KeptRoom>
              <div className="period-head">
                <h3>Period {period}</h3>
                {open.length > 0 ? (
                  <p className="period-open">
                    <span>Open</span>
                    {open.map((block) => {
                      const place = { block, period, term };
                      const count = counts?.get(placeKey(place));
                      return (
                        <button
                          aria-label={`Block ${block} is open${count === undefined ? "" : `, ${count} courses fit`}`}
                          data-none={count === 0 ? "" : undefined}
                          key={block}
                          onClick={() => onPlace(place)}
                          type="button"
                        >
                          <span>{block}</span>
                        </button>
                      );
                    })}
                  </p>
                ) : (
                  <p className="period-open">Full</p>
                )}
              </div>
              {groups.map((group) => (
                <div className="list-group" key={group[0].course.id}>
                  {group.map((piece) => (
                    <ListPiece
                      clashes={group.length > 1}
                      key={piece.course.id}
                      onCourse={onCourse}
                      piece={piece}
                    />
                  ))}
                  {clashes
                    .filter(
                      ({ courseIds, places }) =>
                        places.some((place) => place.period === period) &&
                        group.some(({ course }) =>
                          courseIds.includes(course.id)
                        )
                    )
                    .map((issue) => (
                      <ClashNote issue={issue} key={issue.courseIds.join()} />
                    ))}
                </div>
              ))}
              {here.map(({ course }) => (
                <p className="list-continues" key={course.id}>
                  {course.id} {course.name} continues here from the term before,{" "}
                  {describeCredits(course, true)}.
                </p>
              ))}
            </KeptRoom>
          </section>
        );
      })}
    </div>
  );
}
