import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site/site-page";
import { listedCourses } from "@/lib/catalogue";
import "@/components/courses/courses.css";

export const metadata: Metadata = {
  alternates: { canonical: "/courses/all" },
  description: `The ${listedCourses.length} courses in LiTHePlan by name, each with a page of its own.`,
  title: "All courses by name",
};

const courses = [...listedCourses].sort((a, b) => a.name.localeCompare(b.name));

/** Every course as a plain link, for a visitor without JavaScript: the planner's search and list need it. A page of its own, since the planner would send all 545 to everybody. */
export default function AllCourses() {
  return (
    <SitePage>
      <div className="wrap browse">
        <h1>
          {courses.length} courses <span className="light">by name</span>
        </h1>
        <ul className="all-courses">
          {courses.map(({ id, name }, index) => {
            const letter = name[0].toUpperCase();
            return (
              <li key={id}>
                <span aria-hidden="true" className="programme-letter">
                  {courses[index - 1]?.name[0].toUpperCase() === letter
                    ? ""
                    : letter}
                </span>
                <Link
                  className="programme"
                  href={`/course/${id}`}
                  prefetch={false}
                >
                  <span className="programme-name">{name}</span>
                  <span className="all-code">{id}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </SitePage>
  );
}
