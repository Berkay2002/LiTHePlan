import { XIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { LazyQuestions } from "@/components/plan/lazy-questions";
import { joinWords } from "@/components/plan/places";
import { catalogue, listedById } from "@/lib/catalogue";
import {
  compareHref,
  groupExams,
  MOST_COMPARED,
  type Split,
  splitFacts,
} from "@/lib/compare";
import { splitText } from "@/lib/course-page";
import { describeCampus } from "@/lib/course-words";
import type { CatalogueCourse } from "@/types/course";
import { AddCourse } from "./add-course";
import { CompareAnswer } from "./compare-answer";
import { CopyLink } from "./copy-link";
import { ExamPillars, HourPillars, scheduledOf } from "./pillars";
import { TakeOne } from "./take-one";
import "@/components/shared-plan/shared-plan.css";
import "./compare.css";

const IN_LANGUAGE: Record<string, string> = {
  English: "in English",
  Swedish: "in Swedish",
  "Swedish/English": "in Swedish, or English when somebody needs it",
};

const hoursOf = (course: CatalogueCourse) =>
  scheduledOf(course)
    ? `${course.hours?.scheduled} h scheduled and ${course.hours?.self} h on your own`
    : "scheduled hours not stated";

const examsOf = (course: CatalogueCourse) =>
  groupExams(course.modules)
    .map(({ credits, kind }) => `${kind} ${credits}`)
    .join();

const isSame = (
  courses: CatalogueCourse[],
  read: (course: CatalogueCourse) => string
) => new Set(courses.map(read)).size === 1;

/** The difference itself, as the heading of its drawing. */
function headHours(courses: CatalogueCourse[]): [string, string] {
  const known = courses
    .flatMap((course) => {
      const scheduled = scheduledOf(course);
      return scheduled ? [{ id: course.id, scheduled }] : [];
    })
    .sort((a, b) => b.scheduled - a.scheduled);
  const [most, next] = known;
  if (known.length < courses.length || most.scheduled === next.scheduled) {
    return ["Hours", "in the timetable and on your own"];
  }
  return courses.length === 2
    ? [
        `${most.scheduled - next.scheduled} more scheduled hours`,
        `in ${most.id}`,
      ]
    : ["Most scheduled hours", `in ${most.id}`];
}

function headExams(courses: CatalogueCourse[]): [string, string] {
  const without = courses.filter(
    ({ modules }) => !groupExams(modules).some(({ kind }) => kind === "TEN")
  );
  return without.length > 0 && without.length < courses.length
    ? ["No written exam", `in ${joinWords(without.map(({ id }) => id))}`]
    : ["Examined", "in parts of this size"];
}

function Head({ children: [strong, light] }: { children: [string, string] }) {
  return (
    <h2>
      {strong} <span>{light}</span>
    </h2>
  );
}

const FACTS: {
  name: string;
  valuesOf: (course: CatalogueCourse) => string[];
}[] = [
  { name: "Size", valuesOf: ({ credits }) => [`${credits} hp`] },
  {
    name: "Level",
    valuesOf: ({ level, levelCode }) => [`${level} (${levelCode})`],
  },
  { name: "Huvudområde", valuesOf: ({ huvudomraden }) => huvudomraden },
  { name: "Taught", valuesOf: (course) => [describeCampus(course)] },
  {
    name: "Language",
    valuesOf: ({ language }) => [IN_LANGUAGE[language ?? ""] ?? "not stated"],
  },
];

/** Facts about the same courses in one line. */
const joinSame = (some: Split["some"]) => {
  const lines = new Map<string, string[]>();
  for (const { ids, value } of some) {
    const key = ids.join(" ");
    lines.set(key, [...(lines.get(key) ?? []), value]);
  }
  return [...lines].map(([ids, values]) => ({ ids, values }));
};

/** What tells them apart in words, and one quiet line for all that doesn't. */
function Facts({ courses }: { courses: CatalogueCourse[] }) {
  const facts = FACTS.map(({ name, valuesOf }) => ({
    name,
    ...splitFacts(courses, valuesOf),
  }));
  const common = facts.flatMap((fact) => fact.common);
  if (isSame(courses, hoursOf)) {
    common.push(hoursOf(courses[0]));
  }
  return (
    <section className="compare-facts">
      <dl>
        {facts
          .filter(({ some }) => some.length > 0)
          .map(({ name, some }) => (
            <div key={name}>
              <dt>{name}</dt>
              {joinSame(some).map(({ ids, values }) => (
                <dd key={ids}>
                  {values.join(", ")} <b>{ids}</b>
                </dd>
              ))}
            </div>
          ))}
      </dl>
      {common.length > 0 ? (
        <p className="compare-same">
          The same for {courses.length === 2 ? "both" : "all"}:{" "}
          {common.join(", ")}.
        </p>
      ) : null}
    </section>
  );
}

function LongText({ text }: { text: string }) {
  const [start, rest] = splitText(text, 220);
  return (
    <>
      <p>{start}</p>
      {rest ? (
        <details>
          <summary>Read the rest</summary>
          <p>{rest}</p>
        </details>
      ) : null}
    </>
  );
}

function Before({ courses }: { courses: CatalogueCourse[] }) {
  return (
    <section>
      <h2>What you should know before</h2>
      <ul className="compare-columns">
        {courses.map(({ entryRequirements, id, prerequisites }) => (
          <li key={id}>
            <b className="compare-code">{id}</b>
            {entryRequirements ? (
              <p>
                <strong>Entry requirements:</strong> {entryRequirements}
              </p>
            ) : null}
            {prerequisites ? <LongText text={prerequisites} /> : null}
            {prerequisites || entryRequirements ? null : <p>Not stated.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ComparePage({
  courses,
  notes,
}: {
  courses: CatalogueCourse[];
  /** What the address asked for and didn't get. */
  notes: ReactNode[];
}) {
  const ids = courses.map(({ id }) => id);
  const listed = ids.flatMap((id) => listedById.get(id) ?? []);
  const exams = courses.map((course) => ({
    course,
    parts: groupExams(course.modules),
  }));
  const hasHours = !isSame(courses, hoursOf);
  const hasExams = !isSame(courses, examsOf);
  return (
    <article
      className="compare"
      data-count={courses.length}
      style={
        {
          "--count": courses.length,
          "--most": Math.max(...courses.map(({ credits }) => credits)),
        } as React.CSSProperties
      }
    >
      <div className="wrap">
        {notes.length > 0 ? (
          <ul className="compare-notes">
            {notes.map((note, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes on the page
              <li key={index}>{note}</li>
            ))}
          </ul>
        ) : null}
        <CompareAnswer courses={listed}>
          <ul className="compare-courses">
            {courses.map(({ id, name }) => (
              <li key={id}>
                <h2>
                  <Link href={`/course/${id}`}>{id}</Link>
                </h2>
                <p className="compare-name">{name}</p>
                <TakeOne id={id} />
                {courses.length > 1 ? (
                  <Link
                    aria-label={`Take ${id} out of the comparison`}
                    className="icon-button compare-out"
                    href={compareHref(ids.filter((one) => one !== id))}
                    prefetch={false}
                    scroll={false}
                  >
                    <XIcon aria-hidden="true" size={18} weight="bold" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="compare-ways">
            {courses.length < MOST_COMPARED ? <AddCourse ids={ids} /> : null}
            <CopyLink />
          </p>
        </CompareAnswer>
        <div className="compare-work">
          {hasHours ? (
            <section>
              <Head>{headHours(courses)}</Head>
              <HourPillars courses={courses} />
            </section>
          ) : null}
          {hasExams ? (
            <section>
              <Head>{headExams(courses)}</Head>
              <ExamPillars courses={exams} />
            </section>
          ) : null}
          <Facts courses={courses} />
        </div>
        <Before courses={courses} />
      </div>
      <LazyQuestions terms={catalogue.terms} />
    </article>
  );
}
