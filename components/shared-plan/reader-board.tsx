import Link from "next/link";
import type { CSSProperties } from "react";
import { describeTime, layoutTerm } from "@/components/plan/places";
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

function PieceLink({
  again,
  course,
  note,
  term,
}: {
  /** The second half of a course that is already on the board. */
  again?: boolean;
  course: Course;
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
      <span className="reader-name">{course.name}</span>
      <span className="reader-bar">
        <b>{course.id}</b>
        <YoursToo id={course.id} />
        <span className="reader-credits">{course.credits} hp</span>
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
  return next ? "No set block. Goes on in the next term." : "No set block";
};

/** One term as somebody else reads it: names in the time they take, and empty blocks drawn together. */
export function ReaderBoard({
  courses,
  term,
}: {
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
    ...pieces.map((piece) => ({ ...piece, rivals: null })),
    ...clashes.map(({ block, courses: rivals, period }) => ({
      block,
      course: rivals[0],
      rivals,
      span: 1,
      startsIn: period,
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
        {taken.map(({ block, course, rivals, span, startsIn }) => (
          <li
            className={rivals ? "reader-clash" : undefined}
            data-step={
              !rivals && stepping.has(course.id) ? startsIn : undefined
            }
            key={`${startsIn}-${block}`}
            style={place(startsIn, block, span)}
          >
            {(rivals ?? [course]).map((one) => (
              <PieceLink
                again={isAgain(one.id)}
                course={one}
                key={one.id}
                term={term}
              />
            ))}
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
