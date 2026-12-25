import { XIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Lines } from "@/components/course-page/lines";
import { OnlySwedish } from "@/components/course-page/only-swedish";
import { LazyQuestions } from "@/components/plan/lazy-questions";
import { joinWords } from "@/components/plan/places";
import { catalogue, listedById } from "@/lib/catalogue";
import {
  compareHref,
  type ExamPart,
  groupExams,
  hasWrittenExam,
  MOST_COMPARED,
  type Split,
  splitFacts,
} from "@/lib/compare";
import { courseDetails } from "@/lib/course-details";
import {
  groupProgrammes,
  joinLines,
  languageOf,
  shorten,
  splitNamed,
  splitText,
  sumUpProgrammes,
} from "@/lib/course-page";
import { describeCampus, LANGUAGES } from "@/lib/course-words";
import { findSharedContent } from "@/lib/shared-content";
import type { CatalogueCourse } from "@/types/course";
import { AddCourse } from "./add-course";
import { CompareAnswer } from "./compare-answer";
import { CompareForm } from "./compare-form";
import { CopyLink } from "./copy-link";
import { Examples } from "./examples";
import { ExamLengths, HOURS_PER_HP, HourLengths, scheduledOf } from "./lengths";
import { ProgrammeParts } from "./programme-parts";
import { TakeOne } from "./take-one";
import { guessProgramme, isPair } from "./words";
import "@/components/shared-plan/shared-plan.css";
import "./compare.css";

const hoursOf = (course: CatalogueCourse) =>
  scheduledOf(course)
    ? `${course.hours?.scheduled} h scheduled and ${course.hours?.self} h on your own (preliminary)`
    : "no hours scheduled yet";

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
  const least = known.at(-1);
  if (
    known.length < courses.length ||
    !least ||
    least.scheduled === most.scheduled
  ) {
    return ["Hours", "in the timetable and on your own"];
  }
  if (courses.length === 2) {
    const more = most.scheduled - least.scheduled;
    return [
      `${more} more scheduled ${more === 1 ? "hour" : "hours"}`,
      `in ${most.id}`,
    ];
  }
  return [
    `${least.scheduled} to ${most.scheduled} scheduled hours`,
    most.scheduled === next.scheduled ? "" : `the most in ${most.id}`,
  ];
}

function headExams(courses: CatalogueCourse[]): [string, string] {
  const without = courses.filter(({ modules }) => !hasWrittenExam(modules));
  return without.length > 0 && without.length < courses.length
    ? ["No written exam", `in ${joinWords(without.map(({ id }) => id))}`]
    : ["How they are examined", ""];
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
    valuesOf: ({ language }) => [
      LANGUAGES[language ?? ""] ?? "Language not stated",
    ],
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
  const everyone = courses.length === 2 ? "both" : "all";
  const facts = FACTS.map(({ name, valuesOf }) => ({
    name,
    ...splitFacts(courses, valuesOf),
  }));
  const common = facts
    .filter(({ some }) => some.length === 0)
    .flatMap((fact) => fact.common)
    .map((value) =>
      value.replace(/^(?=Taught|Language)./, (letter) => letter.toLowerCase())
    );
  if (isSame(courses, hoursOf)) {
    common.push(hoursOf(courses[0]));
  }
  return (
    <section className="compare-facts">
      <dl>
        {facts
          .filter(({ some }) => some.length > 0)
          .map(({ common: shared, name, some }) => (
            <div key={name}>
              <dt>{name}</dt>
              {shared.length > 0 ? (
                <dd>
                  {shared.join(", ")} <b>{everyone}</b>
                </dd>
              ) : null}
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
          The same for {everyone}: {common.join(", ")}.
        </p>
      ) : null}
    </section>
  );
}

function LongText({
  children,
  text,
  wanted,
}: {
  children?: ReactNode;
  text: string;
  /** Letters to show before the rest is folded. */
  wanted: number;
}) {
  const [start, rest] = splitText(joinLines(text), wanted);
  return (
    <div lang={languageOf(text)}>
      {children ? <p>{children}</p> : null}
      <OnlySwedish text={text} />
      <Lines text={start} />
      {rest ? (
        <details>
          <summary lang="en">Read the rest</summary>
          <Lines text={rest} />
        </details>
      ) : null}
    </div>
  );
}

/** Which of them names another of them as something to know before: the order to take them in. */
function headBefore(courses: CatalogueCourse[]): string {
  const named = courses.flatMap(({ id, prerequisites }) => {
    const { buildsOn } = courseDetails(id);
    const others = courses.filter(
      (other) =>
        other.id !== id &&
        (buildsOn.includes(other.id) ||
          splitNamed(prerequisites ?? "", [{ id: other.id, name: other.id }])
            .length > 1)
    );
    return others.length > 0
      ? [`${id} names ${joinWords(others.map((one) => one.id))}`]
      : [];
  });
  return named.join(", ");
}

function Before({ courses }: { courses: CatalogueCourse[] }) {
  // Three or four beside each other get less each
  const wanted = courses.length > 2 ? 100 : 220;
  const isNothing = courses.every(
    ({ entryRequirements, prerequisites }) =>
      !(entryRequirements || prerequisites)
  );
  return (
    <section>
      <Head>
        {[
          "What you should know before",
          headBefore(courses) || (isNothing ? "is not stated" : ""),
        ]}
      </Head>
      {isNothing ? null : (
        <ul className="compare-columns" data-pair={isPair(courses)}>
          {courses.map(({ entryRequirements, id, prerequisites }) => (
            <li key={id}>
              <b className="compare-code">{id}</b>
              {entryRequirements ? (
                <LongText text={entryRequirements} wanted={wanted}>
                  <strong lang="en">Entry requirements</strong>
                </LongText>
              ) : null}
              {prerequisites ? (
                <LongText text={prerequisites} wanted={wanted} />
              ) : null}
              {prerequisites || entryRequirements ? null : <p>Not stated</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Both speak of", or by name when only some of them do. */
const headShared = (ids: string[], count: number) => {
  if (ids.length < count) {
    return `${joinWords(ids)} share`;
  }
  return count === 2 ? "Both speak of" : "All of them speak of";
};

/** What they teach in common, large, and what else each of them speaks of. */
function Content({ courses }: { courses: CatalogueCourse[] }) {
  // The words of a Swedish text are never those of an English one, so nothing can be said of what they share
  const inEnglish = courses.filter(
    ({ content }) => content && languageOf(content) === "en"
  );
  const { own, shared } = findSharedContent(inEnglish);
  if (own.every(({ words }) => words.length === 0) && shared.length === 0) {
    return null;
  }
  const describeOwn = ({ content, id }: CatalogueCourse) => {
    const words = own.find((one) => one.id === id)?.words ?? [];
    if (words.length > 0) {
      const isAlso = shared.some(({ ids }) => ids.includes(id));
      return `${isAlso ? "Also " : ""}${words.join(", ")}`;
    }
    if (!content) {
      return "Content not stated";
    }
    if (languageOf(content) !== "en") {
      return "Described in Swedish only";
    }
    return shared.some(({ ids }) => ids.includes(id)) ? null : (
      <Link className="text-link" href={`/course/${id}`}>
        Read its content
      </Link>
    );
  };
  return (
    <section className="compare-content">
      {shared.length > 0 ? (
        shared.map(({ ids, words }) => (
          <div className="compare-shared" key={ids.join()}>
            <h2>{headShared(ids, courses.length)}</h2>
            <p>{words.join(", ")}</p>
          </div>
        ))
      ) : (
        <h2>What each speaks of</h2>
      )}
      <ul className="compare-columns" data-pair={isPair(courses)}>
        {courses
          .map((course) => ({ id: course.id, words: describeOwn(course) }))
          .filter(({ words }) => words !== null)
          .map(({ id, words }) => (
            <li key={id}>
              <b className="compare-code">{id}</b>
              <p>{words}</p>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** The courses closest to these, by what the texts say: a start for the search. */
const alikeTo = (ids: string[]) => [
  ...new Set(
    ids
      .flatMap((id) =>
        courseDetails(id)
          .alike.slice(0, 3)
          .map((one) => one.id)
      )
      .filter((id) => !ids.includes(id))
  ),
];

/** For choosing a programme in the browser: all of them by name, and the specialisations these courses are in. */
const programmesFor = (courses: CatalogueCourse[]) => {
  const used = new Set(
    courses.flatMap(({ inProgrammes }) =>
      inProgrammes.map(({ specialisation }) => specialisation)
    )
  );
  return catalogue.programmes
    .map(({ code, kind, name, specialisations }) => ({
      code,
      kind,
      name,
      specialisations: specialisations
        .filter((one) => used.has(one.code))
        .map((one) => ({ code: one.code, name: shorten(one.name) })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** All that tells them apart. */
function Differences({ courses }: { courses: CatalogueCourse[] }) {
  const exams = courses.map((course) => ({
    course,
    parts: groupExams(course.modules),
  }));
  const sumOf = (parts: ExamPart[]) =>
    parts.reduce((sum, { credits }) => sum + credits, 0);
  // The parts of some courses replace each other, and add up to more than the course gives
  const doubled = exams.filter(
    ({ course, parts }) => sumOf(parts) > course.credits
  );
  const most = Math.max(
    ...exams.map(({ course, parts }) => Math.max(course.credits, sumOf(parts)))
  );
  const hours = Math.max(
    most * HOURS_PER_HP,
    ...courses.map(
      ({ hours: stated }) => (stated?.scheduled ?? 0) + (stated?.self ?? 0)
    )
  );
  return (
    <>
      <div
        className="compare-work"
        style={
          {
            // How many hours one line stands for: a phone has room for half the lines
            "--each-small": Math.ceil(hours / 85),
            "--each-large": Math.ceil(hours / 170),
            "--most": Math.ceil(hours),
          } as CSSProperties
        }
      >
        {isSame(courses, hoursOf) ? null : (
          <section>
            <Head>{headHours(courses)}</Head>
            <HourLengths courses={courses} />
            <p className="compare-same">
              Preliminary, as the university’s pages say
            </p>
          </section>
        )}
        {isSame(courses, examsOf) ? null : (
          <section>
            <Head>{headExams(courses)}</Head>
            <ExamLengths courses={exams} most={most} />
            {exams
              .filter(
                ({ course, parts }) =>
                  hasWrittenExam(course.modules) &&
                  !parts.some(({ kind }) => kind === "TEN")
              )
              .map(({ course: { id } }) => (
                <p key={id}>{id} also has a written exam that gives 0 hp</p>
              ))}
            {doubled.map(({ course: { credits, id } }) => (
              <p className="compare-same" key={id}>
                Some parts of {id} replace each other: together they give{" "}
                {credits} hp
              </p>
            ))}
          </section>
        )}
        <Facts courses={courses} />
      </div>
      <Before courses={courses} />
      <Content courses={courses} />
      <ProgrammeParts
        courses={findListed(courses)}
        programmes={programmesFor(courses)}
        sums={courses.map((course) =>
          sumUpProgrammes(groupProgrammes(course, catalogue.programmes))
        )}
      />
    </>
  );
}

const findListed = (courses: CatalogueCourse[]) =>
  courses.flatMap(({ id }) => listedById.get(id) ?? []);

export function ComparePage({
  courses,
  notes,
}: {
  courses: CatalogueCourse[];
  /** What the address asked for and didn't get. */
  notes: string[];
}) {
  const ids = courses.map(({ id }) => id);
  const listed = findListed(courses);
  const hasRoom = courses.length < MOST_COMPARED;
  return (
    <article
      className="compare"
      style={{ "--count": courses.length } as CSSProperties}
    >
      <div className="wrap">
        {notes.length > 0 ? (
          <ul className="compare-notes">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
        <CompareAnswer courses={listed}>
          <ul className="compare-courses">
            {listed.map((course) => (
              <li key={course.id}>
                <h2>
                  <Link href={`/course/${course.id}`}>{course.id}</Link>
                </h2>
                <p className="compare-name">{course.name}</p>
                <TakeOne
                  course={course}
                  forMasters={guessProgramme(listed) === "6M"}
                />
                <Link
                  aria-label={`Take ${course.id} out of the comparison`}
                  className="icon-button compare-out"
                  href={compareHref(ids.filter((one) => one !== course.id))}
                  prefetch={false}
                  scroll={false}
                >
                  <XIcon aria-hidden="true" size={18} weight="bold" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="compare-ways">
            {hasRoom ? <AddCourse alike={alikeTo(ids)} ids={ids} /> : null}
            {ids.length > 1 ? <CopyLink /> : null}
          </p>
          {hasRoom ? (
            <noscript>
              <CompareForm ids={ids} />
            </noscript>
          ) : null}
        </CompareAnswer>
        {courses.length > 1 ? <Differences courses={courses} /> : null}
        {courses.length === 0 ? <Examples /> : null}
      </div>
      <LazyQuestions terms={catalogue.terms} />
    </article>
  );
}
