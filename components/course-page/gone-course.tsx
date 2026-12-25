"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { removedCourses } from "@/lib/removed-courses";
import type { Course } from "@/types/course";
import { useCode } from "./gone-switch";
import "./course-page.css";

const REPLACED = /^(.*) \w+ (replaces it.*)\.$/;

/** A course that was here: its code thin, as everything that is open, and the one that takes its place in full weight. */
export function GoneCourse({
  successors,
}: {
  successors: Pick<Course, "id" | "level" | "name">[];
}) {
  const code = useCode();
  const course = removedCourses.find((one) => one.code === code);
  if (!course) {
    return null;
  }
  const next = successors.find(({ id }) => id === course.replacedBy);
  // The last sentence about a course with a successor names it: that one is drawn
  const [, why = course.reason, replaces] = REPLACED.exec(course.reason) ?? [];
  return (
    <article
      className="wrap course gone"
      data-struck={course.kind === "not-in-plans" ? undefined : ""}
    >
      <h1>
        <span className="course-code">{course.code}</span>{" "}
        <span className="course-name">{course.name}</span>
      </h1>
      <div className="gone-why">
        <p>{why.replaceAll("'", "’")}</p>
        <p>
          <a className="text-link" href={course.url}>
            {course.code} on Studieinfo
          </a>
        </p>
      </div>
      {course.replacedBy ? (
        <Link
          className="gone-next"
          data-basic={next?.level === "grundnivå" ? "" : undefined}
          href={`/course/${course.replacedBy}`}
        >
          <span>
            <b>{course.replacedBy}</b> {next?.name}
          </span>
          <span>{replaces}</span>
        </Link>
      ) : (
        <ButtonLink href="/courses">All courses</ButtonLink>
      )}
    </article>
  );
}
