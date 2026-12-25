import Link from "next/link";
import type { CSSProperties } from "react";
import {
  describeCredits,
  describeTime,
  findContinuing,
  isHalfHere,
  layoutTerm,
} from "@/components/plan/places";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  courseAppearsInPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import { YoursToo } from "./yours-too";

/** Rows of the board: the periods' names, then two per block, since the lines between pieces start at the bars. */
const rowOf = (block: StudyBlock) => block * 2;

/** In characters: a name shrinks a little rather than break "Telecommunications" in a narrow column. */
const longestWord = ({ name }: Course) =>
  Math.max(...name.split(/[\s-]+/).map((word) => word.length));

function PieceLink({
  again,
  course,
  goesOn,
  isHalf = false,
  note,
  term,
}: {
  /** The second half of a course that is already on the board. */
  again?: boolean;
  course: Course;
  /** The same course takes the block above as well, so only the bar is drawn. */
  goesOn?: boolean;
  /** Only this period's half of the credits. */
  isHalf?: boolean;
  note?: string;
  term: MasterProgramTerm;
}) {
  return (
    <Link
      aria-hidden={again}
      className="reader-piece"
      data-level={course.level === "avancerad nivå" ? "advanced" : "first"}
      href={`/course/${course.id}`}
      prefetch={false}
      tabIndex={again ? -1 : undefined}
    >
      {goesOn ? null : (
        <span
          className="reader-name"
          style={{ "--word": longestWord(course) } as CSSProperties}
        >
          {/* The dash stays with the word before it. */}
          <span>{course.name.replace(" - ", "\u00a0– ")}</span>
        </span>
      )}
      <span className="reader-bar">
        <b>{course.id}</b>
        <YoursToo id={course.id} />
        {again && !isHalf ? null : (
          <span className="reader-credits">
            {describeCredits(course, isHalf).replace(" hp", "")}
            <span className={isHalf ? "reader-unit" : undefined}> hp</span>
          </span>
        )}
        <span className="sr-only">
          , {course.level}, {describeTime(course, term)}
        </span>
      </span>
      {note ? <span className="reader-note">{note}</span> : null}
    </Link>
  );
}

const noteFor = (course: Course, term: MasterProgramTerm) => {
  const next = course.offerings?.find(
    (offering) => offering.term === term
  )?.continues;
  return next ? "No set block, goes on in the next term" : "No set block";
};

/** One term as somebody else reads it: names in the time they take, and empty blocks drawn together. */
export function ReaderBoard({
  before = [],
  courses,
  term,
}: {
  /** The courses of the term before, for the one that goes on into this. */
  before?: Course[];
  courses: Course[];
  term: MasterProgramTerm;
}) {
  const { clashes, gaps, pieces, steps, unplaced } = layoutTerm(courses, term);
  const stepping = new Set(steps.map(({ course }) => course.id));
  const drawn = new Set<string>();
  const isAgain = (id: string) => {
    const again = drawn.has(id);
    drawn.add(id);
    return again;
  };
  const place = (
    period: StudyPeriod,
    block: StudyBlock,
    span = 1
  ): CSSProperties => ({
    gridColumn: `${period + 1} / span ${span}`,
    gridRow: `${rowOf(block)} / span 2`,
  });
  /** In reading order, so that the drawing and what a screen reader says agree. */
  const taken = [
    ...pieces.map((piece) => ({ ...piece, rivals: null, together: false })),
    ...clashes.map(({ block, courses: rivals, period, together }) => ({
      block,
      course: rivals[0],
      // The one that changes block comes last: that is where the line meets its bar.
      rivals: rivals.toSorted(
        (a, b) => Number(stepping.has(a.id)) - Number(stepping.has(b.id))
      ),
      span: 1,
      startsIn: period,
      together,
    })),
  ].sort((a, b) => a.startsIn - b.startsIn || a.block - b.block);

  return (
    <div className="reader-board">
      {STUDY_PERIODS.map((period) => (
        <span
          aria-hidden="true"
          className="reader-period"
          key={period}
          style={{ gridColumn: period + 1 }}
        >
          Period {period}
        </span>
      ))}
      {STUDY_BLOCKS.map((block) => (
        <span
          aria-hidden="true"
          className="reader-block"
          key={block}
          style={{ gridRow: `${rowOf(block)} / span 2` }}
        >
          {block}
        </span>
      ))}
      {gaps.map(({ block, period }) => (
        <span
          aria-hidden="true"
          className="reader-gap"
          key={`${period}-${block}`}
          style={place(period, block)}
        />
      ))}
      {steps.map(({ course, from, to }, index) => (
        <span
          aria-hidden="true"
          className="reader-step"
          data-turn={from < to ? "down" : "up"}
          key={course.id}
          style={
            {
              "--lane": `${((index + 1) / (steps.length + 1)) * 100}%`,
              gridRow: `${rowOf(Math.min(from, to) as StudyBlock) + 1} / ${rowOf(Math.max(from, to) as StudyBlock) + 2}`,
            } as CSSProperties
          }
        />
      ))}
      <ul>
        {taken.map(({ block, course, rivals, span, startsIn, together }) => (
          <li
            className={rivals ? "reader-shared" : undefined}
            data-clash={rivals && !together ? "" : undefined}
            data-period={startsIn}
            data-wide={span === 2 ? "" : undefined}
            key={`${startsIn}-${block}`}
            style={place(startsIn, block, span)}
          >
            {(rivals ?? [course]).map((one) => (
              <PieceLink
                again={isAgain(one.id)}
                course={one}
                goesOn={pieces.some(
                  (above) =>
                    !rivals &&
                    above.course === one &&
                    above.block === block - 1 &&
                    above.startsIn === startsIn &&
                    above.span === span
                )}
                isHalf={span === 1 && isHalfHere(one, term)}
                key={one.id}
                term={term}
              />
            ))}
          </li>
        ))}
        {findContinuing(before, term).map(({ course, periods }) => (
          <li
            className="reader-unplaced"
            key={course.id}
            style={{
              gridColumn: `${periods[0] + 1} / span ${periods.length}`,
            }}
          >
            <PieceLink
              course={course}
              note="Goes on from the term before"
              term={(term - 1) as MasterProgramTerm}
            />
          </li>
        ))}
        {unplaced.map((course) => {
          const periods = STUDY_PERIODS.filter((period) =>
            courseAppearsInPeriod(course, period, term)
          );
          return (
            <li
              className="reader-unplaced"
              key={course.id}
              style={{
                gridColumn: `${(periods[0] ?? 1) + 1} / span ${periods.length || 2}`,
              }}
            >
              <PieceLink
                course={course}
                note={noteFor(course, term)}
                term={term}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
