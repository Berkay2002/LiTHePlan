import { BookmarkSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CSSProperties } from "react";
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
    <section className="choice wrap">
      <h2>
        {courses.map(({ id, name }, index) => (
          <span key={id}>
            {index ? "or " : null}
            {name}
            {index ? "?" : " "}
          </span>
        ))}
      </h2>
      <div className="choice-sides">
        {courses.map((course) => (
          <div key={course.id}>
            <p className="choice-hours">
              <b>{course.hours?.scheduled}</b> hours in the timetable
            </p>
            <p className="choice-exam">
              {groupExams(course.modules).map(({ credits, kind }) => (
                <span key={kind} style={{ "--hp": credits } as CSSProperties}>
                  <b>{KINDS[kind]}</b> {credits} hp
                </span>
              ))}
            </p>
            <p className="choice-term">Given in term {inTerms(course.id)}</p>
          </div>
        ))}
      </div>
      <div className="choice-ways">
        <Link className="button" href={compareHref([...CHOICE])}>
          Compare them
        </Link>
        <p>
          <BookmarkSimpleIcon aria-hidden="true" size={24} weight="fill" />
          Can’t decide? Press Maybe. The course stays beside your plan, and
          isn’t counted.
        </p>
      </div>
    </section>
  );
}
