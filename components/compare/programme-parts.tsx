"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { Select } from "@/components/ui/select";
import { describePart } from "@/lib/course-words";
import type { ListedCourse, Programme } from "@/types/course";
import { isPair } from "./words";

/** What each course is in the visitor's own programme. In all programmes, counted, until one is chosen. */
export function ProgrammeParts({
  courses,
  programmes,
  sums,
}: {
  courses: ListedCourse[];
  programmes: Pick<Programme, "code" | "kind" | "name" | "specialisations">[];
  /** What each course is in all programmes, in the order of the courses. */
  sums: string[];
}) {
  const { programme: code, setProgramme } = usePlan();
  const own = programmes.find((one) => one.code === code);
  return (
    <section className="compare-programme" id="programme">
      <h2>{own ? "In your programme" : "In the programmes"}</h2>
      <div className="needs-script">
        <Select
          any="All programmes"
          label="Programme"
          onChange={setProgramme}
          options={programmes.map(({ code: value, kind, name }) => ({
            group: kind === "master" ? "Master’s programme" : "Civilingenjör",
            label: name,
            value,
          }))}
          placeholder="Choose your programme"
          value={own?.code ?? null}
        />
      </div>
      <ul className="compare-columns" data-pair={isPair(courses)}>
        {courses.map((course, index) => {
          const parts = describePart(course, own);
          return (
            <li key={course.id}>
              <b className="compare-code">{course.id}</b>
              {own ? (
                (parts.length > 0 ? parts : ["Not in its plan"]).map((part) => (
                  <p key={part}>{part}</p>
                ))
              ) : (
                <p>{sums[index]}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
