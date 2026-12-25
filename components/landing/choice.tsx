import Link from "next/link";
import type { CSSProperties } from "react";
import { MaybeButton } from "@/components/course-page/maybe-button";
import { compareHref, groupExams } from "@/lib/compare";
import { CHOICE, inTerms, known } from "./example";

const KINDS: Record<string, string> = {
  LAB: "Labs",
  MUN: "Oral exam",
  PROJ: "Project",
  SEM: "Seminars",
  TEN: "Exam",
  UPG: "Assignments",
};

/** Two courses under the question a student asks, with what tells them apart. */
export function Choice() {
  const courses = CHOICE.map(known);
  return (
    <section className="versus wrap">
      <h2>
        {courses.map(({ id, name }, index) => (
          <span key={id}>
            {index ? "or " : null}
            {name}
            {index ? "?" : " "}
          </span>
        ))}
      </h2>
      <p>Both fit the example plan. This is what tells them apart.</p>
      <div className="versus-sides">
        {courses.map((course) => (
          <div key={course.id}>
            <p className="versus-hours">
              <b>{course.hours?.scheduled}</b> hours in the timetable
            </p>
            <p
              className="versus-exam"
              data-basic={course.level === "grundnivå" ? "" : undefined}
            >
              {groupExams(course.modules).map(({ credits, kind }) => (
                <span key={kind} style={{ "--hp": credits } as CSSProperties}>
                  <b>{KINDS[kind]}</b> {credits} hp
                </span>
              ))}
            </p>
            <p className="versus-term">Given in term {inTerms(course.id)}</p>
            <MaybeButton id={course.id} />
          </div>
        ))}
      </div>
      <div className="versus-ways">
        <p>
          Maybe is for real: it keeps a course on your own list, out of the sum.
        </p>
        <Link className="button" href={compareHref([...CHOICE])}>
          Compare them
        </Link>
      </div>
    </section>
  );
}
