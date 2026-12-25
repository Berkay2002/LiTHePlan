import type { CSSProperties } from "react";
import type { ExamPart } from "@/lib/compare";
import type { CatalogueCourse } from "@/types/course";

/** Short enough to stand in a pillar on a phone with four of them. */
const KINDS: Record<string, string> = {
  LAB: "Labs",
  MUN: "Oral exam",
  PROJ: "Project",
  SEM: "Seminars",
  TEN: "Exam",
  UPG: "Assignments",
};

/** What the university counts for one hp, so that hours and credits are drawn to the same scale. */
const HOURS_PER_HP = 80 / 3;

const tall = (hours: number) => ({ "--hours": hours }) as CSSProperties;

const levelOf = ({ level }: CatalogueCourse) =>
  level === "avancerad nivå" ? "advanced" : "first";

/** The scheduled hours when the page states them. Many say 0 before the course is planned. */
export const scheduledOf = ({ hours }: CatalogueCourse): number | null =>
  hours?.scheduled || null;

/** A course's work cut where teaching ends and your own begins. All stand on the same ground, so they compare by eye. */
export function HourPillars({ courses }: { courses: CatalogueCourse[] }) {
  return (
    <ul className="pillars">
      {courses.map((course) => {
        const scheduled = scheduledOf(course);
        const self = course.hours?.self;
        return (
          <li key={course.id}>
            <span aria-hidden="true" className="pillar">
              <span
                className="pillar-own"
                style={tall(self ?? course.credits * HOURS_PER_HP)}
              />
              {scheduled ? (
                <span
                  className="pillar-part"
                  data-level={levelOf(course)}
                  style={tall(scheduled)}
                />
              ) : null}
            </span>
            <span className="pillar-code">{course.id}</span>
            {scheduled ? (
              <span className="pillar-sum">
                <b>{scheduled} h</b> scheduled
              </span>
            ) : (
              <span className="pillar-sum">Scheduled hours not stated</span>
            )}
            {scheduled && self !== null ? (
              <span className="pillar-rest">{self} h on your own</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The same pillars, cut by what gives the credits. */
export function ExamPillars({
  courses,
}: {
  courses: { course: CatalogueCourse; parts: ExamPart[] }[];
}) {
  return (
    <ul className="pillars">
      {courses.map(({ course, parts }) => (
        <li key={course.id}>
          <span className="pillar">
            {parts.toReversed().map(({ credits, kind }) => (
              <span
                className="pillar-part"
                data-level={levelOf(course)}
                key={kind}
                style={tall(credits * HOURS_PER_HP)}
              >
                <b>{KINDS[kind]}</b> <span>{credits} hp</span>
              </span>
            ))}
          </span>
          <span className="pillar-code">{course.id}</span>
        </li>
      ))}
    </ul>
  );
}
