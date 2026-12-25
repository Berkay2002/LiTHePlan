import type { CSSProperties } from "react";
import type { ExamPart } from "@/lib/compare";
import type { CatalogueCourse } from "@/types/course";

/** Short enough to stand in a piece on a phone. */
const KINDS: Record<string, string> = {
  LAB: "Labs",
  MUN: "Oral exam",
  PROJ: "Project",
  SEM: "Seminars",
  TEN: "Exam",
  UPG: "Assignments",
};

/** What the university counts for one hp, so that hours and credits are drawn to the same scale. */
export const HOURS_PER_HP = 80 / 3;

const long = (hours: number) => ({ "--hours": hours }) as CSSProperties;

const levelOf = ({ level }: CatalogueCourse) =>
  level === "avancerad nivå" ? "advanced" : "first";

/** The scheduled hours, or null for the 0 that many pages say before the course is planned: it never means "no teaching". */
export const scheduledOf = ({ hours }: CatalogueCourse): number | null =>
  hours?.scheduled || null;

/** Each course's work in lines, as on its own page: heavy in the timetable, thin on your own. All start at the same edge. */
export function HourLengths({ courses }: { courses: CatalogueCourse[] }) {
  return (
    <ul className="lengths">
      {courses.map((course) => {
        const scheduled = scheduledOf(course);
        const self = course.hours?.self ?? null;
        const isKnown = scheduled !== null && self !== null;
        return (
          <li key={course.id}>
            <p className="length-words">
              <b className="compare-code">{course.id}</b>{" "}
              {scheduled ? (
                <span>
                  <b className="compare-code">{scheduled}</b> scheduled
                </span>
              ) : (
                <span>No hours scheduled yet</span>
              )}{" "}
              {isKnown ? <span>{self} on your own</span> : null}
            </p>
            {isKnown ? (
              <span
                aria-hidden="true"
                className="length length-hours"
                data-level={levelOf(course)}
                style={long(scheduled + self)}
              >
                <i style={long(scheduled)} />
                <i />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="length length-unknown"
                style={long(course.credits * HOURS_PER_HP)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A letter, and the edges of a piece, in the narrowest phone’s 288 px. The credits can stand under the kind. */
const LETTER = 8;
const EDGES = 16;

/** The course as one piece, cut by what gives its credits. */
export function ExamLengths({
  courses,
  most,
}: {
  courses: { course: CatalogueCourse; parts: ExamPart[] }[];
  /** The credits that fill the whole width. */
  most: number;
}) {
  // Either all say it in their pieces or all beside their code
  const hasRoom = courses.every(({ parts }) =>
    parts.every(({ credits, kind }) => {
      const longest = Math.max(
        ...`${KINDS[kind]} ${credits}_hp`.split(" ").map((word) => word.length)
      );
      return longest * LETTER + EDGES < (credits / most) * 288;
    })
  );
  return (
    <ul className="lengths">
      {courses.map(({ course, parts }) => (
        <li key={course.id}>
          <p className="length-words">
            <b className="compare-code">{course.id}</b>{" "}
            {hasRoom ? null : (
              <span>
                {parts
                  .map(({ credits, kind }) => `${KINDS[kind]} ${credits}`)
                  .join(", ")}{" "}
                hp
              </span>
            )}
            {parts.length === 0 ? <span>Not stated</span> : null}
          </p>
          <span
            aria-hidden={hasRoom ? undefined : true}
            className="length"
            data-level={levelOf(course)}
          >
            {parts.map(({ credits, kind }) => (
              <span
                className="length-part"
                key={kind}
                style={long(credits * HOURS_PER_HP)}
              >
                {hasRoom ? (
                  <>
                    <b>{KINDS[kind]}</b> <span>{credits} hp</span>
                  </>
                ) : null}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
