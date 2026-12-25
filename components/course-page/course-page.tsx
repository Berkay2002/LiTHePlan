import Link from "next/link";
import { capitalise, joinWords } from "@/components/plan/places";
import { CourseRules } from "@/components/rules/course-rules";
import removed from "@/data/removed-courses.json";
import { catalogue, listedCourses } from "@/lib/catalogue";
import {
  cutSlabs,
  type ExcludedCourse,
  findExcluded,
  findNeighbours,
  gradingInWords,
  groupProgrammes,
  joinAlike,
  languageOf,
  leadOf,
  listWays,
  type Neighbour,
  noticeOf,
  type ProgrammePart,
  type ProgrammeRow,
  partInWords,
  readLines,
  splitText,
  teachingInWords,
} from "@/lib/course-page";
import { EMPTY_QUERY, findCourses, writeQuery } from "@/lib/course-query";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { CatalogueCourse, Offering, RemovedCourse } from "@/types/course";
import { CourseWays } from "./course-ways";
import "./course-page.css";

export function CoursePage({ course }: { course: CatalogueCourse }) {
  const excluded = findExcluded(
    course,
    catalogue.courses,
    removed as RemovedCourse[]
  );
  const programmes = groupProgrammes(course, catalogue.programmes);
  const forEngineers = programmes.filter(({ isMaster }) => !isMaster);
  const masterTerms = course.offerings
    .map(({ term }) => term)
    .filter((term) => !forEngineers.some(({ terms }) => terms.includes(term)));
  const ways = listWays(course);
  const [{ offering }] = ways;
  const term = forEngineers.length > 0 ? offering.term : offering.term - 6;

  return (
    <article className="wrap course">
      <div
        className="course-first"
        data-several={ways.length > 1 ? "" : undefined}
      >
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
          <div className="course-aside">
            <p className="course-worth">
              <b>{course.credits} hp</b> <span lang="sv">{course.level}</span>
            </p>
            <p className="course-taught">{teachingInWords(course)}</p>
            <noscript>
              <p>Adding it to a plan needs JavaScript</p>
            </noscript>
          </div>
        </header>
        <CourseWays
          course={listedCourses.find(({ id }) => id === course.id) ?? course}
          masterTerms={[...new Set(masterTerms)]}
          terms={catalogue.terms}
        />
      </div>
      <div className="course-pair">
        <Contents course={course} />
        <div className="course-side">
          <Parts course={course} />
          <Facts course={course} />
        </div>
      </div>
      <Programmes rows={programmes} />
      <CourseRules courseId={course.id} />
      {excluded.length > 0 ? (
        <Either course={course} excluded={excluded} />
      ) : null}
      <Beside
        course={course}
        neighbours={findNeighbours(
          course,
          offering,
          catalogue.courses,
          new Set(excluded.map(({ id }) => id))
        )}
        offering={offering}
        term={term}
      />
    </article>
  );
}

/** The university says this of one course and another, never of the others among themselves: only this one is named above. */
function Either({
  course,
  excluded,
}: {
  course: CatalogueCourse;
  excluded: ExcludedCourse[];
}) {
  return (
    <section className="course-part">
      <h2>Can’t count in the same degree as {course.id}</h2>
      <ul className="either">
        {excluded.map(({ id, name, onSite }) => (
          <li key={id}>
            {onSite ? (
              <Link
                className="either-code"
                href={`/course/${id}`}
                prefetch={false}
              >
                {id}
              </Link>
            ) : (
              <span className="either-code">{id}</span>
            )}
            <span>{name ?? "Not in terms 7 to 9"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Lines = ({ text }: { text: string }) =>
  readLines(text).map((part) =>
    typeof part === "string" ? (
      <p key={part}>{part}</p>
    ) : (
      <ul key={part[0]}>
        {part.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    )
  );

function LongText({ lead, text }: { lead?: boolean; text: string }) {
  const first = lead ? leadOf(text) : "";
  const [start, rest] = splitText(text.slice(first.length));
  return (
    <div className="course-text" lang={languageOf(text)}>
      {first ? <p className="course-lead">{first}</p> : null}
      {start ? <Lines text={start} /> : null}
      {rest ? (
        <details>
          <summary lang="en">Read the rest</summary>
          <Lines text={rest} />
        </details>
      ) : null}
    </div>
  );
}

function Contents({ course }: { course: CatalogueCourse }) {
  const { content, entryRequirements, prerequisites } = course;
  const texts = [
    { text: entryRequirements, title: "Entry requirements" },
    { text: prerequisites, title: "What you should know before" },
    {
      text: noticeOf(course.specificInformation),
      title: "Note from the university",
    },
  ].filter((one): one is { text: string; title: string } => Boolean(one.text));
  return (
    <div className="course-main">
      {content ? (
        <section className="course-part">
          <h2>What it is about</h2>
          <LongText lead text={content} />
        </section>
      ) : null}
      {texts.map(({ text, title }) => (
        <section className="course-part" key={title}>
          <h2>{title}</h2>
          <LongText text={text} />
        </section>
      ))}
    </div>
  );
}

/** The course cut into what it is examined by: each part as tall as its credits. */
function Parts({ course }: { course: CatalogueCourse }) {
  const kind = course.level === "avancerad nivå" ? "solid" : "open";
  const sum = course.modules.reduce((total, one) => total + one.credits, 0);
  const parts = [...course.modules].sort((a, b) => b.credits - a.credits);
  if (parts.length === 1) {
    const [{ code, credits, grading, name }] = parts;
    return (
      <section className="course-part">
        <h2>How it is examined</h2>
        <div>
          <p className="course-lead">
            {name}, {credits} hp
          </p>
          <p className="parts-only">
            {code}, {gradingInWords(grading).toLowerCase()}
          </p>
        </div>
      </section>
    );
  }
  return (
    <section className="course-part">
      <h2>How it is examined</h2>
      <div>
        <ul
          className="parts"
          style={
            { "--hp": `${Math.min(2, 14 / sum)}rem` } as React.CSSProperties
          }
        >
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

const partText = (
  { ecv, specialisations }: ProgrammePart,
  isAfterSpecial: boolean
) => {
  if (specialisations.length > 0) {
    return `${partInWords(ecv)} in ${joinWords(specialisations)}`;
  }
  return isAfterSpecial && ecv === "E"
    ? "Otherwise elective"
    : partInWords(ecv);
};

const termsInWords = (terms: number[], isMaster: boolean) =>
  `${terms.length > 1 ? "terms" : "term"} ${joinWords(
    terms.map((term) => (isMaster ? term - 6 : term))
  )}`;

function Programmes({ rows }: { rows: ProgrammeRow[] }) {
  return (
    <section className="course-part">
      <h2>
        {rows.length === 1
          ? "In one programme’s plan"
          : `In ${rows.length} programmes’ plans`}
      </h2>
      <ul className="course-programmes">
        {joinAlike(rows).map(
          ({ isMaster, notes, parts, programmes, terms }) => (
            <li key={programmes[0].code}>
              <div className="course-programmes-part">
                {parts.map((part, index) => (
                  <p data-ecv={part.ecv} key={part.ecv}>
                    {partText(
                      part,
                      parts
                        .slice(0, index)
                        .some(
                          ({ specialisations }) => specialisations.length > 0
                        )
                    )}
                    {parts.length === 1
                      ? `, ${termsInWords(terms, isMaster)}`
                      : null}
                  </p>
                ))}
                {parts.length > 1 ? (
                  <p>{capitalise(termsInWords(terms, isMaster))}</p>
                ) : null}
              </div>
              <div>
                <ul className="course-programmes-names">
                  {programmes.map(({ code, name }) => (
                    <li key={code}>
                      <Link href={`/programme/${code}`} prefetch={false}>
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
                {notes.map(({ text, where }) => (
                  <p className="course-programmes-note" key={text}>
                    <q lang={languageOf(text)}>{text}</q>
                    {where ? ` (${where})` : null}
                  </p>
                ))}
              </div>
            </li>
          )
        )}
      </ul>
    </section>
  );
}

/** The gaps a course leaves in its term, filled with the names of what could stand there. */
function Beside({
  course,
  neighbours,
  offering,
  term,
}: {
  course: CatalogueCourse;
  neighbours: Neighbour[];
  offering: Offering;
  term: number;
}) {
  if (neighbours.length === 0) {
    return null;
  }
  // Where no course for the same students fits, the way to all the others
  const open = STUDY_PERIODS.flatMap((period) =>
    STUDY_BLOCKS.filter(
      (block) =>
        !(
          offering.periods[period]?.includes(block) ||
          neighbours.some(
            (one) =>
              one.block === block && (one.span === 2 || one.period === period)
          )
        )
    ).map((block) => {
      const query = {
        ...EMPTY_QUERY,
        block,
        campus: offering.campus,
        period,
        term: offering.term,
      };
      return {
        block,
        count: findCourses(listedCourses, query).length,
        href: `/courses?${writeQuery(query)}`,
        period,
      };
    })
  );
  return (
    <section className="course-part beside-part">
      <h2>
        What fits beside it <span>in term {term}</span>
      </h2>
      <div className="beside">
        {STUDY_PERIODS.map((period) => (
          <span
            aria-hidden="true"
            className="time-period"
            key={period}
            style={{ gridColumn: period + 1 }}
          >
            Period {period}
          </span>
        ))}
        {STUDY_BLOCKS.map((block) => (
          <span
            aria-hidden="true"
            className="time-block"
            key={block}
            style={{ gridRow: block + 1 }}
          >
            Block {block}
          </span>
        ))}
        <ul className="beside-places">
          {STUDY_PERIODS.flatMap((period) =>
            STUDY_BLOCKS.map((block) => (
              <li
                aria-hidden="true"
                className="time-gap"
                key={`${period}-${block}`}
                style={{ gridColumn: period, gridRow: block }}
              />
            ))
          )}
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
          {open.map(({ block, count, href, period }) => (
            <li
              key={`${period}-${block}-others`}
              style={{ gridColumn: period, gridRow: block }}
            >
              <Link href={href} prefetch={false}>
                <b>{count}</b> courses at this time
              </Link>
            </li>
          ))}
          {neighbours.map(({ block, id, name, period, span }) => (
            <li
              className={span === 2 ? "beside-through" : undefined}
              key={id}
              style={{ gridColumn: `${period} / span ${span}`, gridRow: block }}
            >
              <Link href={`/course/${id}`} prefetch={false}>
                <b>{id}</b> {name}
                {span === 2 ? ", both periods" : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

function Facts({ course }: { course: CatalogueCourse }) {
  const facts = [
    { name: "Level", value: `${course.level} (${course.levelCode})` },
    {
      name: "Huvudområde",
      value: joinWords(course.huvudomraden) || "Inget huvudområde",
    },
    { name: "Examiner", value: course.examinator },
  ].filter(({ value }) => value);
  return (
    <section className="course-part">
      <h2>On the university’s page</h2>
      <div>
        <dl className="studieinfo-facts">
          {facts.map(({ name, value }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd lang={name === "Examiner" ? undefined : "sv"}>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="course-source">
          <a className="text-link" href={course.url}>
            {course.id} on Studieinfo
          </a>
          <span>Read on {readOn}</span>
        </p>
      </div>
    </section>
  );
}
