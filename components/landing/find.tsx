import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CSSProperties } from "react";
import { listedCourses } from "@/lib/catalogue";
import { writeQuery } from "@/lib/course-query";
import type { ListedCourse } from "@/types/course";
import { narrowDown } from "./example";

const PITCH = { x: 30, y: 17 };
const PIECE = { height: 13, width: 26 };

/** Every course as a piece too small for its code. One path for each level, so that 545 pieces are two elements. */
function EveryCourse({ perRow }: { perRow: number }) {
  const rows = Math.ceil(listedCourses.length / perRow);
  const draw = (level: ListedCourse["level"], inset: number) =>
    listedCourses
      .flatMap((course, index) =>
        course.level === level
          ? [
              `M${(index % perRow) * PITCH.x + inset} ${Math.floor(index / perRow) * PITCH.y + inset}h${PIECE.width - inset * 2}v${PIECE.height - inset * 2}h-${PIECE.width - inset * 2}z`,
            ]
          : []
      )
      .join("");
  return (
    <svg
      aria-hidden="true"
      className="find-every"
      data-per-row={perRow}
      viewBox={`0 0 ${perRow * PITCH.x - (PITCH.x - PIECE.width)} ${rows * PITCH.y - (PITCH.y - PIECE.height)}`}
    >
      <path className="find-solid" d={draw("avancerad nivå", 0)} />
      <path className="find-line" d={draw("grundnivå", 1)} />
    </svg>
  );
}

const isBasic = ({ level }: ListedCourse) =>
  level === "grundnivå" ? "" : undefined;

/** The list as it gets shorter: at every step fewer pieces, and larger ones, until the last can be read. */
export function Find() {
  const { fitting, steps } = narrowDown();
  return (
    <section className="find wrap">
      <h2>Find yours among {listedCourses.length}.</h2>
      <EveryCourse perRow={45} />
      <EveryCourse perRow={22} />
      <ol className="find-steps">
        {steps.map(({ courses, query, words }, index) => (
          <li key={words} style={{ "--step": index } as CSSProperties}>
            <h3>
              <Link href={`/courses?${writeQuery(query)}`} prefetch={false}>
                <b>{courses.length}</b> {words}
              </Link>
            </h3>
            <p aria-hidden="true" className="find-pieces">
              {courses.map((course) => (
                <span data-basic={isBasic(course)} key={course.id}>
                  {course.id}
                </span>
              ))}
            </p>
          </li>
        ))}
        <li>
          <h3>
            <b>{fitting.length}</b> that fit the example plan
          </h3>
          <ul className="find-last">
            {fitting.map((course) => (
              <li key={course.id}>
                <Link href={`/course/${course.id}`} prefetch={false}>
                  <b className="code">{course.id}</b> <span>{course.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      </ol>
      <search>
        <form action="/courses" className="find-search">
          <label htmlFor="landing-search">Or search</label>
          <input
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="search"
            id="landing-search"
            name="q"
            placeholder="Machine learning"
            required
            spellCheck={false}
            type="search"
          />
          <button aria-label="Search the courses" type="submit">
            <MagnifyingGlassIcon aria-hidden="true" size={32} weight="bold" />
          </button>
          <p>By code, name or examiner, in English or Swedish.</p>
        </form>
      </search>
    </section>
  );
}
