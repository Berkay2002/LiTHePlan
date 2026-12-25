import { Fragment } from "react";
import { joinWords } from "@/components/plan/places";
import { listedById } from "@/lib/catalogue";
import { getRulesNaming } from "@/lib/programme-rules";
import { RuleWords } from "./rule-text";
import "./rules.css";

const CODES = /\b[A-Z]{3,4}\d{2,3}\b/g;

/** What programmes' degree rules say about this course. Nothing at all when no rule names it. */
export function CourseRules({ courseId }: { courseId: string }) {
  const rules = getRulesNaming(courseId);
  if (rules.length === 0) {
    return null;
  }
  const others = new Set(
    rules
      .flatMap(({ en }) => en.match(CODES) ?? [])
      .filter((id) => id !== courseId)
  );
  const courses = Object.fromEntries(
    [...others].flatMap((id) => {
      const course = listedById.get(id);
      return course ? [[id, course.name]] : [];
    })
  );
  return (
    <section aria-labelledby="course-rules" className="course-rules">
      <h2 id="course-rules">In the degree rules</h2>
      {rules.map(({ en, programmes, sv }) => (
        <div key={sv}>
          <h3>{joinWords(programmes.map(({ name }) => name))}</h3>
          <p>
            <RuleWords courses={courses} text={en} />
          </p>
          <details>
            <summary>Show the Swedish text</summary>
            <p className="rule-source" lang="sv">
              {sv}
            </p>
          </details>
          <p className="rule-source">
            On Studieinfo:{" "}
            {programmes.map(({ code, url }, index) => (
              <Fragment key={code}>
                {index > 0 ? ", " : null}
                <a href={url}>{code}</a>
              </Fragment>
            ))}
          </p>
        </div>
      ))}
    </section>
  );
}
