import Link from "next/link";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { compareHref } from "@/lib/compare";
import { inTerms, known, PAIR } from "./example";

/** Courses that the university doesn't let count beside another one in this list. */
const inPairs = (() => {
  const ids = new Set(listedCourses.map(({ id }) => id));
  return new Set(
    catalogue.courses.flatMap(({ excludes, id }) =>
      excludes.filter((other) => ids.has(other)).flatMap((other) => [id, other])
    )
  ).size;
})();

/** The trap that no timetable shows: two courses of 6 hp that together give 6. */
export function Pair() {
  const [first, second] = PAIR.map(known);
  return (
    <section className="pair wrap">
      <h2>Two courses can count as one.</h2>
      <div className="pair-sum">
        {[first, second].map((course, index) => (
          <div key={course.id}>
            <p className="pair-number">
              {index ? <i>+</i> : null}
              {course.credits}
            </p>
            <p>
              <Link href={`/course/${course.id}`} prefetch={false}>
                <b>{course.id}</b> {course.name}
              </Link>
              <span>term {inTerms(course.id)}</span>
            </p>
          </div>
        ))}
        <div>
          <p className="pair-number">
            <i>=</i>
            {first.credits}
          </p>
          <p>
            <b>hp in your degree</b>
          </p>
        </div>
      </div>
      <div className="pair-words">
        <p>
          They never clash, so no timetable warns you. LiTHePlan does, before
          you add the second one. {inPairs} of the {listedCourses.length}{" "}
          courses can’t count together with another one here.
        </p>
        <Link className="text-link" href={compareHref([...PAIR])}>
          See the two side by side
        </Link>
      </div>
    </section>
  );
}
