import Link from "next/link";
import type { CSSProperties } from "react";
import {
  describeCredits,
  describeTime,
  findContinuing,
  isHalfHere,
  joinRows,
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

/** Rows of the board: the periods' names, then one per block. */
const rowOf = (block: StudyBlock) => block + 1;

function PieceLink({
  again,
  aside,
  course,
  isHalf = false,
  isMarked,
  note,
  term,
}: {
  /** The second half of a course that is already on the board. */
  again?: boolean;
  /** In a clash: pushed away from the seam, where the line of a course that changes block runs. */
  aside?: boolean;
  course: Course;
  /** Only this period's half of the credits. */
  isHalf?: boolean;
  /** Says so when the reader has the course too. */
  isMarked: boolean;
  note?: string;
  term: MasterProgramTerm;
}) {
  return (
    <Link
      aria-hidden={again}
      className="reader-piece"
      data-aside={aside ? "" : undefined}
      data-level={course.level === "avancerad nivå" ? "advanced" : "first"}
      href={`/course/${course.id}`}
      prefetch={false}
      tabIndex={again ? -1 : undefined}
    >
      {/* The dash stays with the word before it. The one word too long for the narrowest place may divide. */}
      <span className="reader-name">
        {course.name
          .replace(" – ", "\u00a0– ")
          .replace("harmaceutical", "harma\u00adceutical")}
      </span>
      <span className="reader-foot">
        <b>{course.id}</b>
        {isMarked ? <YoursToo id={course.id} /> : null}
        {again && !isHalf ? null : (
          <span className="reader-credits">
            {describeCredits(course, isHalf)}
          </span>
        )}
        <span className="sr-only">, {course.level}, </span>
        <span className="reader-time">{describeTime(course, term)}</span>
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
  isMarked = true,
  term,
}: {
  /** The courses of the term before, for the one that goes on into this. */
  before?: Course[];
  courses: Course[];
  /** Whether courses the reader has too say so. */
  isMarked?: boolean;
  term: MasterProgramTerm;
}) {
  const { clashes, gaps, pieces, steps, unplaced } = layoutTerm(courses, term);
  /** Order in a clash: the line of a course that changes block leaves the upper one at its top, and ends at the foot. */
  const orderIn = (block: StudyBlock, { id }: Course) => {
    const step = steps.find(({ course }) => course.id === id);
    if (!step) {
      return 0;
    }
    return block === Math.min(step.from, step.to) ? -1 : 1;
  };
  const drawn = new Set<string>();
  const isAgain = (id: string) => {
    const again = drawn.has(id);
    drawn.add(id);
    return again;
  };
  const place = (
    period: StudyPeriod,
    block: StudyBlock,
    span = 1,
    rows = 1
  ): CSSProperties => ({
    gridColumn: `${period + 1} / span ${span}`,
    gridRow: `${rowOf(block)} / span ${rows}`,
  });
  /** In reading order, so that the drawing and what a screen reader says agree. */
  const taken = [
    ...joinRows(pieces).map((piece) => ({
      ...piece,
      rivals: null,
      together: false,
    })),
    ...clashes.map(({ block, courses: rivals, period, together }) => ({
      block,
      course: rivals[0],
      rivals: rivals.toSorted((a, b) => orderIn(block, a) - orderIn(block, b)),
      rows: 1,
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
          style={{ gridRow: rowOf(block) }}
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
              gridRow: `${rowOf(Math.min(from, to) as StudyBlock)} / ${rowOf(Math.max(from, to) as StudyBlock) + 1}`,
            } as CSSProperties
          }
        />
      ))}
      <ul>
        {taken.map(
          ({ block, course, rivals, rows, span, startsIn, together }) => (
            <li
              className={rivals ? "reader-shared" : undefined}
              data-clash={rivals && !together ? "" : undefined}
              data-period={startsIn}
              data-wide={span === 2 ? "" : undefined}
              key={`${startsIn}-${block}`}
              style={place(startsIn, block, span, rows)}
            >
              {(rivals ?? [course]).map((one, index, all) => (
                <PieceLink
                  again={isAgain(one.id)}
                  aside={
                    index !== (orderIn(block, all[0]) < 0 ? 0 : all.length - 1)
                  }
                  course={one}
                  isHalf={span === 1 && isHalfHere(one, term)}
                  isMarked={isMarked}
                  key={one.id}
                  term={term}
                />
              ))}
            </li>
          )
        )}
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
              isMarked={isMarked}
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
                isMarked={isMarked}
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
