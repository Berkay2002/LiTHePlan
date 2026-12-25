import Link from "next/link";
import { CourseAfter } from "@/components/course-page/course-after";
import { CourseHours } from "@/components/course-page/course-hours";
import { catalogue, getCourse, listedById } from "@/lib/catalogue";
import { idsAfter, listLater } from "@/lib/course-after";
import { courseDetails } from "@/lib/course-details";
import { rankHours } from "@/lib/course-page";
import { CLOSE, known } from "./example";

/** One course from its own page, live: what builds on it moves when the term does, and its hours one by one. */
export function CloseUp() {
  const course = known(CLOSE);
  const later = listLater(
    idsAfter(CLOSE, courseDetails(CLOSE)).flatMap((id) => getCourse(id) ?? [])
  );
  return (
    <section className="deep dark">
      <div className="wrap">
        <p className="deep-course">
          <b>{course.id}</b> {course.name}
        </p>
        <CourseAfter
          course={listedById.get(CLOSE) ?? course}
          isMasterOnly={false}
          later={later}
          source={
            <Link className="text-link" href={`/course/${CLOSE}`}>
              Everything about {CLOSE}
            </Link>
          }
          terms={catalogue.terms}
        >
          <h3>Know before</h3>
          <p>{course.prerequisites}</p>
        </CourseAfter>
        <CourseHours
          hours={course.hours}
          isAdvanced
          rank={rankHours(course, catalogue.courses)}
        />
      </div>
    </section>
  );
}
