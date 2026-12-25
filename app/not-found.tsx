import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SitePage } from "@/components/site/site-page";
import { LostCourses } from "@/components/states/lost-courses";
import { LostWords } from "@/components/states/lost-words";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { EMPTY_QUERY, findCourses, forProgramme } from "@/lib/course-query";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import "@/components/states/states.css";

export const metadata: Metadata = { title: "Page not found" };

/** As the list has them for somebody who hasn't chosen a programme. */
const courses = listedCourses.map((course) => forProgramme(course, null));
const terms = MASTER_PROGRAM_TERMS.map((term) => ({
  count: findCourses(courses, { ...EMPTY_QUERY, term }).length,
  season: catalogue.terms[term].toLowerCase(),
  term,
}));

export default function NotFound({ words }: { words?: ReactNode }) {
  return (
    <SitePage>
      <div className="wrap state">
        <div className="state-words">
          {words ?? <LostWords />}
          {/* A plain form, so that it works without JavaScript too. */}
          <form action="/courses" className="state-search">
            <TextField
              label="Find a course"
              name="q"
              placeholder="Code, name or subject"
              required
              type="search"
            />
            <Button type="submit">Search</Button>
          </form>
          <div className="state-actions">
            <ButtonLink href="/courses" quiet>
              All courses
            </ButtonLink>
            <ButtonLink href="/profile/edit" quiet>
              My plan
            </ButtonLink>
          </div>
        </div>
        <LostCourses>
          <section className="state-list">
            <h2>Courses by term</h2>
            <ul>
              {terms.map(({ count, season, term }) => (
                <li key={term}>
                  <Link className="state-row" href={`/courses?term=${term}`}>
                    <span className="state-large state-count">{count}</span>
                    <span className="state-link">
                      courses in term {term}, {season}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </LostCourses>
      </div>
    </SitePage>
  );
}
