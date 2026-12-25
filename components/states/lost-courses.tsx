"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useMemo } from "react";
import { capitalise, describeTime } from "@/components/plan/places";
import { useCourses } from "@/components/plan/plan-provider";
import { CourseFigure } from "@/components/ui/figure";
import { nearestCourses } from "@/lib/nearest-courses";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";

/** The courses an address was probably meant for; without a guess, what the server drew. */
export function LostCourses({ children }: { children: ReactNode }) {
  const { courses } = useCourses();
  const pathname = usePathname();
  const nearest = useMemo(
    () => (courses ? nearestCourses(pathname, courses.values()) : []),
    [courses, pathname]
  );

  if (nearest.length === 0) {
    return children;
  }
  return (
    <section className="state-list">
      <h2>Did you mean</h2>
      <ul>
        {nearest.map((course) => {
          const term =
            MASTER_PROGRAM_TERMS.find((value) =>
              course.offerings.some((offering) => offering.term === value)
            ) ?? 7;
          return (
            <li key={course.id}>
              <Link className="state-row" href={`/course/${course.id}`}>
                <CourseFigure course={course} term={term} />
                <span>
                  <b className="state-large">{course.id}</b>
                  <span className="state-link">{course.name}</span>
                  <span className="state-soft">
                    {capitalise(describeTime(course, term))}, {course.credits}{" "}
                    hp
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
