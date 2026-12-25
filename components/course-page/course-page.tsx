import Link from "next/link";
import {
  cutSlabs,
  type ExcludedCourse,
  findExcluded,
  findNeighbours,
  gradingInWords,
  groupProgrammes,
  languageOf,
  listWays,
  type Neighbour,
  type ProgrammeRow,
  partInWords,
  splitText,
} from "@/lib/course-page";
import removed from "@/data/removed-courses.json";
import { catalogue, listedCourses } from "@/lib/catalogue";
import type {
  CatalogueCourse,
  ListedCourse,
  Offering,
  RemovedCourse,
} from "@/types/course";
import { CourseWays } from "./course-ways";
import "./course-page.css";

const NAMES: Record<string, string> = {
  English: "Taught in English",
  Swedish: "Taught in Swedish",
  "Swedish/English":
    "Taught in Swedish, or in English when someone in the group needs it",
};

const list = (words: string[], last = "and") =>
  words.length > 1
    ? `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`
    : words.join("");

/** The internships are "Distans" too, but at a workplace; only courses that are taught are distance learning. */
const placeInWords = (course: CatalogueCourse) => {
  const places = [...new Set(course.offerings.map(({ campus }) => campus))];
  if (places.includes("Distans")) {
    return course.name.startsWith("Internship")
      ? "At a workplace"
      : "At a distance";
  }
  return `In ${list(places)}`;
};

export function CoursePage({ course }: { course: CatalogueCourse }) {
  const ways = listWays(course.offerings);
  const excluded = findExcluded(
    course,
    catalogue.courses,
    removed as RemovedCourse[]
  );
  const programmes = groupProgrammes(course, catalogue.programmes);
  const isMasterOnly = programmes.every(({ isMaster }) => isMaster);
  const neighbours = findNeighbours(
    course,
    ways[0],
    catalogue.courses,
    new Set(excluded.map(({ id }) => id))
  );
  const termName = (term: number) => `term ${isMasterOnly ? term - 6 : term}`;

  return (
    <article className="course">
      <div className="wrap course-first">
        <header className="course-head">
          <h1>
            <span className="course-code">{course.id}</span>{" "}
            <span className="course-name">{course.name}</span>
          </h1>
          {course.nameSv === course.name ? null : (
            <p className="course-sv" lang="sv">
              {course.nameSv}
            </p>
          )}
          <p className="course-worth">
            <b>{course.credits} hp</b> <span lang="sv">{course.level}</span>
          </p>
          <p className="course-taught">
            {course.language ? `${NAMES[course.language]}. ` : ""}
            {placeInWords(course)}.
          </p>
        </header>
        <CourseWays
          course={
            listedCourses.find(({ id }) => id === course.id) as ListedCourse
          }
          isMasterOnly={isMasterOnly}
          terms={catalogue.terms}
          ways={ways}
        />
      </div>
      {excluded.length > 0 ? (
        <Either course={course} excluded={excluded} />
      ) : null}
      <Contents course={course} />
      <Parts course={course} />
      <Programmes rows={programmes} termName={termName} />
      <Beside
        course={course}
        neighbours={neighbours}
        offering={ways[0]}
        termName={termName(ways[0].term)}
      />
      <Source course={course} />
    </article>
  );
}

function Either({
  course,
  excluded,
}: {
  course: CatalogueCourse;
  excluded: ExcludedCourse[];
}) {
  return (
    <section className="wrap course-part">
      <h2>Only one of these counts in a degree</h2>
      <ul className="either">
        <li>
          <b className="either-code">{course.id}</b>
          <span>{course.name}</span>
        </li>
        {excluded.map(({ id, name, onSite }) => (
          <li key={id}>
            {onSite ? (
              <Link className="either-code" href={`/course/${id}`}>
                {id}
              </Link>
            ) : (
              <span className="either-code">{id}</span>
            )}
            <span>{name ?? "Not given in these terms"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LongText({ lead, text }: { lead?: boolean; text: string }) {
  const [first, after] = lead ? splitText(text, 140) : ["", text];
  const [start, rest] = splitText(after);
  return (
    <div className="course-text" lang={languageOf(text)}>
      {first ? <p className="course-lead">{first}</p> : null}
      {start ? <p>{start}</p> : null}
      {rest ? (
        <details>
          <summary lang="en">Read the rest</summary>
          <p>{rest}</p>
        </details>
      ) : null}
    </div>
  );
}

function Contents({ course }: { course: CatalogueCourse }) {
  const notice = course.excludes.length > 0 ? "" : course.specificInformation;
  const texts = [
    { text: course.content, title: "What it is about" },
    { text: course.entryRequirements, title: "What you must have to take it" },
    { text: course.prerequisites, title: "What you should know before" },
    { text: notice, title: "Also good to know" },
  ].filter((one): one is { text: string; title: string } => Boolean(one.text));
  return (
    <>
      {texts.map(({ text, title }) => (
        <section className="wrap course-part" key={title}>
          <h2>{title}</h2>
          <LongText lead={text === course.content} text={text} />
        </section>
      ))}
    </>
  );
}

/** The course cut into what it is examined by: each part as tall as its credits. */
function Parts({ course }: { course: CatalogueCourse }) {
  const kind = course.level === "avancerad nivå" ? "solid" : "open";
  const sum = course.modules.reduce((total, one) => total + one.credits, 0);
  const parts = [...course.modules].sort((a, b) => b.credits - a.credits);
  return (
    <section className="wrap course-part">
      <h2>How it is examined</h2>
      <div>
        <ul className="parts">
          {parts.map(({ code, credits, grading, name }) => (
            <li
              data-empty={credits === 0 ? "" : undefined}
              key={code}
              style={{ "--credits": credits } as React.CSSProperties}
            >
              <span className={`parts-slab time-slab-${kind}`}>
                {credits > 0 ? <b>{credits} hp</b> : "no hp"}
              </span>
              <span className="parts-name">
                {name}
                <small>
                  {code}, {gradingInWords(grading).toLowerCase()}
                </small>
              </span>
            </li>
          ))}
        </ul>
        {sum > course.credits ? (
          <p className="parts-note">
            Some of these replace each other: together they give{" "}
            {course.credits} hp.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Programmes({
  rows,
  termName,
}: {
  rows: ProgrammeRow[];
  termName: (term: number) => string;
}) {
  return (
    <section className="wrap course-part">
      <h2>
        {rows.length === 1
          ? "In one programme’s plan"
          : `In ${rows.length} programmes’ plans`}
      </h2>
      <ul className="programmes">
        {rows.map(({ code, isMaster, name, parts, terms }) => (
          <li key={code}>
            <span className="programmes-name">{name}</span>
            <span className="programmes-part">
              {parts.map(({ ecv, specialisations }) => (
                <span data-ecv={ecv} key={ecv}>
                  {partInWords(ecv)}
                  {specialisations.length > 0
                    ? ` in ${list(specialisations)}`
                    : ""}
                </span>
              ))}
            </span>
            <span className="programmes-term">
              {isMaster
                ? `Term ${list(terms.map((term) => `${term - 6}`))}`
                : `Term ${list(terms.map(String))}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The gaps a course leaves in its term, filled with the names of what could stand there. */
function Beside({
  course,
  neighbours,
  offering,
  termName,
}: {
  course: CatalogueCourse;
  neighbours: Neighbour[];
  offering: Offering;
  termName: string;
}) {
  if (neighbours.length === 0) {
    return null;
  }
  return (
    <section className="wrap course-part">
      <h2>
        What fits beside it <span className="light">in {termName}</span>
      </h2>
      <ul className="beside">
        {cutSlabs(offering.periods, course.credits).map((slab) => (
          <li
            className={`beside-own time-slab-${course.level === "avancerad nivå" ? "solid" : "open"}`}
            key={`${slab.period}-${slab.from}`}
            style={{
              gridColumn: `${slab.period} / span ${slab.span}`,
              gridRow: `${slab.from} / ${slab.to + 1}`,
            }}
          >
            {course.id}
          </li>
        ))}
        {neighbours.map(({ block, id, name, period, span }) => (
          <li
            key={id}
            style={{ gridColumn: `${period} / span ${span}`, gridRow: block }}
          >
            <Link href={`/course/${id}`} prefetch={false}>
              <b>{id}</b> {name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

function Source({ course }: { course: CatalogueCourse }) {
  const facts = [
    ["Level", `${course.level} (${course.levelCode})`],
    ["Huvudområde", list(course.huvudomraden) || "None"],
    ["Examiner", course.examinator],
  ].filter(([, value]) => value);
  return (
    <section className="wrap course-part">
      <h2>The rest</h2>
      <div>
        <dl className="facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="course-source">
          <a className="text-link" href={course.url}>
            {course.id} on Studieinfo
          </a>{" "}
          is the university’s own page. This one was read from it on {readOn}.
        </p>
      </div>
    </section>
  );
}
