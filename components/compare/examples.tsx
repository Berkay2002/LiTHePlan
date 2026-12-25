import Link from "next/link";
import { TermFigure } from "@/components/plan/term-figure";
import { listedById } from "@/lib/catalogue";
import { compareHref, drawTerms } from "@/lib/compare";
import { describeVerdict, forStudent } from "./words";

/** Two that share a term, and two that want the same time. `words.test.ts` fails when a yearly update changes that. */
export const EXAMPLES = [
  ["TDDE01", "TDDD43"],
  ["TDDD48", "TDDE41"],
];

/** Before anything is chosen: what the page answers, on real courses that lead to their own comparison. */
export function Examples() {
  return (
    <section>
      <h2>Can I take both?</h2>
      <ul className="compare-examples">
        {EXAMPLES.map((ids) => {
          const student = forStudent(
            ids.flatMap((id) => listedById.get(id) ?? []),
            null
          );
          const { how, title } = describeVerdict(student);
          const [{ courses, terms }] = drawTerms(student.courses).answer;
          return (
            <li key={ids.join()}>
              <Link href={compareHref(ids)} prefetch={false}>
                <TermFigure courses={courses} term={terms[0]} />
                <span>
                  <b>{title}</b> {how}
                  {courses.map(({ id, name }) => (
                    <small key={id}>
                      {id} {name}
                    </small>
                  ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
