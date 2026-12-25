import Link from "next/link";
import type { CSSProperties } from "react";
import { joinWords } from "@/components/plan/places";
import { groupExams } from "@/lib/compare";
import { courseDetails } from "@/lib/course-details";
import { CLOSE, known } from "./example";

const EXAM_WORDS: Record<string, string> = {
  LAB: "labs",
  MUN: "an oral exam",
  PROJ: "a project",
  SEM: "seminars",
  TEN: "a written exam",
  UPG: "assignments",
};

/** One course as the hours it takes, one line each: heavy in the timetable, thin on your own. */
export function CloseUp() {
  const course = known(CLOSE.id);
  const scheduled = course.hours?.scheduled ?? 0;
  const self = course.hours?.self ?? 0;
  const { continues, opens } = courseDetails(CLOSE.id);
  const later = [...new Set([...opens, ...continues.ids])].map(known);
  return (
    <section className="close dark">
      <div className="wrap">
        <h2>
          {course.name} <span>is {scheduled + self} hours.</span>
        </h2>
        <div
          className="close-hours"
          style={{ "--hours": scheduled, "--self": self } as CSSProperties}
        >
          <p>
            <b>{scheduled}</b> in the timetable
          </p>
          <p>
            <b>{self}</b> on your own
          </p>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </div>
        <dl className="close-facts">
          <div>
            <dt>You show what you know in</dt>
            <dd>
              {joinWords(
                groupExams(course.modules).map(
                  ({ credits, kind }) => `${EXAM_WORDS[kind]}, ${credits} hp`
                )
              )}
            </dd>
          </div>
          <div>
            <dt>It helps to know</dt>
            <dd>{course.prerequisites}</dd>
          </div>
          <div>
            <dt>It leads on to</dt>
            <dd>
              {later.map(({ id, name }) => (
                <Link href={`/course/${id}`} key={id} prefetch={false}>
                  {name}
                </Link>
              ))}
            </dd>
          </div>
        </dl>
        <Link className="text-link" href={`/course/${course.id}`}>
          Everything about {course.id}
        </Link>
      </div>
    </section>
  );
}
