import type { CSSProperties } from "react";
import {
  capitalise,
  describeTime,
  joinWords,
  layoutTerm,
} from "@/components/plan/places";
import { findPlanIssues } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { termNumber } from "@/lib/term-names";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course, Programme } from "@/types/course";
import type { StudentProfileTerms } from "@/types/profile";
import {
  asProfile,
  countCourses,
  coursesIn,
  describeIssue,
  describeSum,
  formatDate,
  type NameTerm,
} from "./words";
import "./print.css";

const levelOf = ({ level }: Course) =>
  level === "avancerad nivå" ? "advanced" : "first";

const cell = (period: number, block: number, span = 1): CSSProperties => ({
  gridColumn: `${period + 1} / span ${span}`,
  gridRow: block + 1,
});

/** One term in codes. Printers leave out backgrounds, so a thick edge stands for what is filled on the screen. */
function PaperBoard({
  courses,
  term,
}: {
  courses: Course[];
  term: MasterProgramTerm;
}) {
  const { clashes, gaps, pieces, steps } = layoutTerm(courses, term);
  return (
    <div aria-hidden="true" className="paper-board">
      {STUDY_PERIODS.map((period) => (
        <span key={period} style={{ gridColumn: period + 1, gridRow: 1 }}>
          Period {period}
        </span>
      ))}
      {STUDY_BLOCKS.map((block) => (
        <span key={block} style={{ gridColumn: 1, gridRow: block + 1 }}>
          {block}
        </span>
      ))}
      {gaps.map(({ block, period }) => (
        <i key={`${period}-${block}`} style={cell(period, block)} />
      ))}
      {steps.map(({ course, from, to }, index) => (
        <u
          data-turn={from < to ? "down" : "up"}
          key={course.id}
          style={
            {
              "--lane": `${((index + 1) / (steps.length + 1)) * 100}%`,
              gridRow: `${Math.min(from, to) + 1} / ${Math.max(from, to) + 2}`,
            } as CSSProperties
          }
        />
      ))}
      {pieces.map(({ block, course, span, startsIn }) => (
        <b
          data-level={levelOf(course)}
          key={`${startsIn}-${block}`}
          style={cell(startsIn, block, span)}
        >
          {course.id}
        </b>
      ))}
      {clashes.map(({ block, courses: rivals, period, together }) => (
        <div
          data-clash={together ? undefined : ""}
          key={`${period}-${block}`}
          style={cell(period, block)}
        >
          {rivals.map((course) => (
            <b data-level={levelOf(course)} key={course.id}>
              {course.id}
            </b>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * A plan as one sheet of A4, for a study counsellor or a wall. Nothing on the screen; when the page is printed it takes
 * the place of everything else. Put it last in `main`.
 */
export function PlanPaper({
  address,
  programme,
  readOn,
  terms,
}: {
  /** Where the plan can be opened again, without https://. */
  address: string;
  programme: Pick<Programme, "code" | "kind" | "name"> | null;
  /** The day the course data was read, YYYY-MM-DD. */
  readOn: string;
  terms: StudentProfileTerms;
}) {
  const profile = asProfile(terms);
  const {
    advancedCredits,
    leftOut,
    termEvaluations,
    totalCourses,
    totalCredits,
  } = evaluateProfile(profile);
  const name: NameTerm = (term) =>
    termNumber(term, programme?.kind ?? "civilingenjör");
  const inPlan = coursesIn(terms);
  const issues = findPlanIssues(profile, inPlan);

  return (
    <div className="plan-paper">
      <h1>
        Plan for terms {joinWords(MASTER_PROGRAM_TERMS.map(name))}
        <span>{programme?.name}</span>
      </h1>
      <p className="paper-sum">
        {countCourses(totalCourses)}
        <br />
        {describeSum(totalCredits, advancedCredits)}
      </p>
      <div className="paper-terms">
        {MASTER_PROGRAM_TERMS.map((term, index) => (
          <div key={term}>
            <h2>
              Term {name(term)}
              <span>{termEvaluations[index].totalCredits} hp</span>
            </h2>
            <PaperBoard courses={terms[term]} term={term} />
          </div>
        ))}
      </div>
      <p className="paper-key">
        <b data-level="advanced">Thick edge</b> avancerad nivå
        <b data-level="first">Thin edge</b> grundnivå
      </p>
      {issues.length > 0 ? (
        <ul>
          {issues.map((issue) => (
            <li key={JSON.stringify(issue)}>
              {"term" in issue ? `Term ${name(issue.term)}: ` : null}
              {describeIssue(issue, name, { inPlan, leftOut, programme })}
            </li>
          ))}
        </ul>
      ) : null}
      <table>
        <thead>
          <tr>
            <th>Course</th>
            <th>Code</th>
            <th>hp</th>
            <th>Level</th>
            <th>Time</th>
          </tr>
        </thead>
        {MASTER_PROGRAM_TERMS.filter((term) => terms[term].length > 0).map(
          (term) => (
            <tbody key={term}>
              <tr>
                <th colSpan={5} scope="rowgroup">
                  Term {name(term)}
                </th>
              </tr>
              {terms[term].map((course) => (
                <tr key={course.id}>
                  <td>{course.name}</td>
                  <td>{course.id}</td>
                  <td>{course.credits}</td>
                  <td>{course.level}</td>
                  <td>{capitalise(describeTime(course, term))}</td>
                </tr>
              ))}
            </tbody>
          )
        )}
      </table>
      <p className="paper-foot">
        LiTHePlan, unofficial and not affiliated with Linköping University.
        Course data read on {formatDate(readOn)}.
        <br />
        <b>{address}</b>
      </p>
    </div>
  );
}
