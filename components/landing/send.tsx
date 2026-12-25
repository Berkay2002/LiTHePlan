import Link from "next/link";
import { capitalise, describeTime } from "@/components/plan/places";
import { getProgramme } from "@/lib/catalogue";
import { encodePlan, type PlanCodes } from "@/lib/plan-link";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { SITE_URL } from "@/lib/site";
import { EXAMPLE, FRIENDS, planOf } from "./example";

const plan = planOf(EXAMPLE.plan);

/** The link is the plan: every code can be read in it. Under it the same plan on paper. */
export function Send() {
  const path = `/profile/${encodePlan(EXAMPLE.plan as PlanCodes, EXAMPLE.programme)}`;
  const { host } = new URL(SITE_URL);
  const { totalCourses, totalCredits, advancedCredits } = evaluateProfile(plan);
  // A line may break after every dash, and nowhere else
  const parts = `${host}${path}`.split(/(?<=[-_/])/);
  return (
    <section className="send wrap">
      <h2>Your plan is a link.</h2>
      <Link className="send-link" href={path} prefetch={false}>
        {parts.map((part, index) => {
          const [code] = part.split(/[-_]/);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the address never changes on the page
            <span data-code={/^T/.test(part) ? "" : undefined} key={index}>
              {FRIENDS.includes(code) ? (
                <>
                  <mark>{code}</mark>
                  {part.slice(code.length)}
                </>
              ) : (
                part
              )}
              <wbr />
            </span>
          );
        })}
      </Link>
      <p className="send-friend">
        A friend opens it and sees your plan, with <mark>yours too</mark> beside
        what they have as well. No account, for either of you.
      </p>
      <div className="paper">
        <p className="paper-head">
          <b>Plan for terms 7, 8 and 9</b>
          <span>{getProgramme(EXAMPLE.programme)?.name}</span>
          <span>
            {totalCourses} courses, {totalCredits} hp, {advancedCredits} of them
            avancerad nivå
          </span>
        </p>
        <table>
          <caption className="sr-only">
            The example plan as it is printed
          </caption>
          {MASTER_PROGRAM_TERMS.map((term) => (
            <tbody key={term}>
              <tr>
                <th colSpan={4} scope="rowgroup">
                  Term {term}
                </th>
              </tr>
              {plan.terms[term].map((course) => (
                <tr key={course.id}>
                  <td>{course.id}</td>
                  <td>{course.name}</td>
                  <td>{course.credits} hp</td>
                  <td>{capitalise(describeTime(course, term))}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="send-print">
        Print it on one page and take it to your study counsellor.
      </p>
    </section>
  );
}
