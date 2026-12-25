import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site/site-page";
import { listedCourses } from "@/lib/catalogue";
import "@/components/courses/courses.css";
import "./letters.css";

export const metadata: Metadata = {
  alternates: { canonical: "/courses/all" },
  description: `The ${listedCourses.length} courses in LiTHePlan by name, each with a page of its own.`,
  title: "All courses by name",
};

const courses = [...listedCourses].sort((a, b) => a.name.localeCompare(b.name));
const letterOf = ({ name }: { name: string }) => name[0].toUpperCase();
const letters = [...new Set(courses.map(letterOf))];

/** Every course as a plain link, for a visitor without JavaScript: the planner's search and list need it. A page of its own, since the planner would send all 545 to everybody. */
export default function AllCourses() {
  return (
    <SitePage>
      <div className="wrap browse">
        <h1>
          {courses.length} courses <span className="light">by name</span>
        </h1>
        <nav aria-label="First letter" className="letters">
          {letters.map((letter) => (
            <a href={`#letter-${letter}`} key={letter}>
              {letter}
            </a>
          ))}
        </nav>
        <ul className="all-courses">
          {courses.map((course, index) => {
            const { id, name } = course;
            const letter = letterOf(course);
            const isFirst =
              index === 0 || letterOf(courses[index - 1]) !== letter;
            return (
              <li id={isFirst ? `letter-${letter}` : undefined} key={id}>
                <span aria-hidden="true" className="programme-letter">
                  {isFirst ? letter : ""}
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
