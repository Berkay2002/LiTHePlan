import Link from "next/link";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { GoneCourse } from "@/lib/shared-plan";

/** The courses of a plan that can't be read today, with the reason where the university gives one. */
export function GoneCourses({
  courses,
  nameTerm,
}: {
  courses: GoneCourse[];
  nameTerm: (term: MasterProgramTerm) => number;
}) {
  return courses.length > 0 ? (
    <section aria-labelledby="gone" className="gone-courses">
      <h2 id="gone">Not in the course list</h2>
      <ul>
        {courses.map(({ id, name, reason, replacedBy, term }) => (
          <li key={id}>
            <h3>{name ?? id}</h3>
            <p>
              {name ? `${id}, term` : "Term"} {nameTerm(term)}.{" "}
              {reason ?? "No course here has this code."}
            </p>
            {replacedBy ? (
              <Link className="text-link" href={`/course/${replacedBy}`}>
                Open {replacedBy}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  ) : null;
}
