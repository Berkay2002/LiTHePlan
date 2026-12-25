import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { capitalise, joinWords } from "@/components/plan/places";
import { RuleWords } from "@/components/rules/rule-text";
import programmeRules from "@/data/programme-rules.json";
import { catalogue, listedById, listedCourses } from "@/lib/catalogue";
import { compareHref, MOST_COMPARED } from "@/lib/compare";
import {
  idsAfter,
  listLater,
  NAMED_IN_SWEDISH,
  sayNaming,
} from "@/lib/course-after";
import { createCounter } from "@/lib/course-beside";
import { type CourseDetails, courseDetails } from "@/lib/course-details";
import {
  cutSlabs,
  type ExcludedCourse,
  findExcluded,
  findNeighbours,
  gradingInWords,
  groupProgrammes,
  type JoinedRow,
  joinAlike,
  joinLines,
  languageOf,
  leadOf,
  listWays,
  type Neighbour,
  nameSpecialisations,
  noticeOf,
  type ProgrammePart,
  type ProgrammeRow,
  partInWords,
  rankHours,
  readLines,
  sayName,
  splitNamed,
  splitText,
  sumUpProgrammes,
  teachingInWords,
} from "@/lib/course-page";
import { EMPTY_QUERY, writeQuery } from "@/lib/course-query";
import { readGoals } from "@/lib/plan-goals";
import { listCompulsory } from "@/lib/plan-with";
import { offeringsFor } from "@/lib/programme-offerings";
import { type CourseRule, getRulesNaming } from "@/lib/programme-rules";
import { removedCourses } from "@/lib/removed-courses";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { CatalogueCourse, ListedCourse, Offering } from "@/types/course";
import type { ProgrammeRules } from "@/types/programme-rules";
import { AtThisTime } from "./at-this-time";
import { CourseAfter } from "./course-after";
import { CourseHours } from "./course-hours";
import { CourseWays } from "./course-ways";
import { FitNote } from "./fit-note";
import { Lines } from "./lines";
import { MaybeButton } from "./maybe-button";
import { OnlySwedish } from "./only-swedish";
import { OrderNote } from "./order-note";
import { OwnFirst } from "./own-first";
import { PlanWith } from "./plan-with";
import { EarlyWalk, Walk, WalkOn } from "./walk";
import "./course-page.css";
import "./course-more.css";

const goals = readGoals(programmeRules as unknown as ProgrammeRules);

export function CoursePage({ course }: { course: CatalogueCourse }) {
  const excluded = findExcluded(course, catalogue.courses, removedCourses);
  const programmes = groupProgrammes(course, catalogue.programmes);
  const forEngineers = programmes.filter(({ isMaster }) => !isMaster);
  const masterTerms = course.offerings
    .map(({ term }) => term)
    .filter((term) => !forEngineers.some(({ terms }) => terms.includes(term)));
  const ways = listWays(course);
  // An engineer's first time, where the course stands earlier in a master's programme
  const given = offeringsFor(course, null).map(({ term }) => term);
  const { offering } = ways.find((way) => given.includes(way.term)) ?? ways[0];
  const isMasterOnly = forEngineers.length === 0;
  const term = isMasterOnly ? offering.term - 6 : offering.term;
  const listed = listedCourses.find(({ id }) => id === course.id) ?? course;
  const details = courseDetails(course.id);
  const specialisations = Object.fromEntries(
    catalogue.programmes.flatMap((programme) =>
      nameSpecialisations(programme)
        .filter(({ code }) =>
          course.inProgrammes.some(
            ({ specialisation }) => specialisation === code
          )
        )
        .map((one) => [one.code, sayName(one)])
    )
  );
  const later = listLater(findListed(idsAfter(course.id, details)));
  const known = (
    <Known
      course={course}
      heading={later.length > 0 ? "h3" : "h2"}
      named={findListed(details.buildsOn)}
    />
  );

  return (
    <article className="wrap course">
      <EarlyWalk />
      <Walk id={course.id} />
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
              <b>{course.credits} hp</b>{" "}
              <span lang="sv">
                {course.level} ({course.levelCode})
              </span>
            </p>
            {course.hours?.scheduled ? (
              <p>
                <a href="#hours">
                  <b>{course.hours.scheduled} hours</b> scheduled
                </a>
              </p>
            ) : null}
            {later.length > 0 ? (
              <p>
                <a href="#after">
                  <b>{later.length}</b>{" "}
                  {later.length === 1 ? "course builds" : "courses build"} on it
                </a>
              </p>
            ) : null}
            <p className="course-taught">{teachingInWords(course)}</p>
            <MaybeButton id={course.id} />
            <noscript>
              <p>Adding it to a plan needs JavaScript</p>
            </noscript>
          </div>
        </header>
        <CourseWays
          course={listed}
          masterTerms={[...new Set(masterTerms)]}
          specialisations={specialisations}
          terms={catalogue.terms}
        />
      </div>
      <PlanWith
        compulsory={listCompulsory(course, catalogue.courses)}
        course={listed}
        goals={goals}
        specialisations={specialisations}
      />
      {later.length > 0 ? (
        <CourseAfter
          course={listed}
          isMasterOnly={isMasterOnly}
          later={later}
          source={
            <AfterSource
              details={details}
              id={course.id}
              later={later.map(({ id }) => id)}
            />
          }
          terms={catalogue.terms}
        >
          {known}
        </CourseAfter>
      ) : null}
      <div className="course-pair">
        <div className="course-main">
          <Contents course={course} details={details}>
            {later.length > 0 ? null : (
              <>
                <section className="course-part">{known}</section>
                <GoOn details={details} />
              </>
            )}
          </Contents>
          <Programmes courseId={course.id} rows={programmes} />
        </div>
        <div className="course-side">
          <CourseHours
            hours={course.hours}
            isAdvanced={course.level === "avancerad nivå"}
            rank={rankHours(course, catalogue.courses)}
          />
          <Parts course={course} />
          <Facts course={course} />
        </div>
      </div>
      <Close alike={details.alike} course={course} excluded={excluded} />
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
      <WalkOn id={course.id} />
    </article>
  );
}

const findListed = (ids: string[]) =>
  ids.flatMap((id) => listedById.get(id) ?? []);

/** The page's own words about what to go on with, on one line however they are listed there. */
function Continues({
  details: { continues, swedish },
}: {
  details: CourseDetails;
}) {
  return (
    <q lang={swedish?.includes("continues") ? "sv" : undefined}>
      {readLines(continues.text).flat().join(", ").replace(/\.$/, "")}
    </q>
  );
}

/** Who says that the courses build on this one: its own page, or theirs. */
function AfterSource({
  details,
  id,
  later,
}: {
  details: CourseDetails;
  id: string;
  later: string[];
}) {
  const naming = later.filter((one) => details.opens.includes(one)).length;
  const inSwedish = NAMED_IN_SWEDISH[id];
  return (
    <p className="after-source">
      {details.continues.text ? (
        <>
          The course’s own page names what to go on with:{" "}
          <Continues details={details} />.{" "}
        </>
      ) : null}
      {inSwedish ? `The Swedish page also names ${inSwedish}. ` : null}
      {naming > 0
        ? `${sayNaming(naming, later.length)} ${id} as something to know before. `
        : null}
      That is advice from the university, not a requirement.
    </p>
  );
}

/** Some pages name only older courses or subjects to go on with, and nothing in the catalogue. */
const GoOn = ({ details }: { details: CourseDetails }) =>
  details.continues.text ? (
    <section className="course-part">
      <h2>What to go on with</h2>
      <p className="course-text">
        <Continues details={details} />
      </p>
    </section>
  ) : null;

/** What the university wants a student to know before, with the courses it names there as links. */
function Known({
  course: { id, prerequisites },
  heading: Heading,
  named,
}: {
  course: CatalogueCourse;
  heading: "h2" | "h3";
  named: ListedCourse[];
}) {
  return (
    <>
      <Heading>What you should know before</Heading>
      <div className="course-text">
        {prerequisites ? (
          <div lang={languageOf(prerequisites)}>
            <OnlySwedish text={prerequisites} />
            <Lines
              say={(line) => (
                <Named named={named} text={line} whole={prerequisites} />
              )}
              text={prerequisites}
            />
          </div>
        ) : (
          <p>Not stated</p>
        )}
        <OrderNote id={id} named={named.map(({ id }) => id)} />
      </div>
    </>
  );
}

/** Courses that overlap with this one: some can't count beside it, the others say much the same words. */
function Close({
  alike,
  course,
  excluded,
}: {
  alike: CourseDetails["alike"];
  course: CatalogueCourse;
  excluded: ExcludedCourse[];
}) {
  if (alike.length + excluded.length === 0) {
    return null;
  }
  // As many as can be compared with it at once
  const closest = alike.slice(0, MOST_COMPARED - 1);
  const gone = excluded.filter(({ onSite }) => !onSite);
  return (
    <section className="course-part close">
      <h2>Close to it</h2>
      <ul className="close-list">
        {/* The university says this of one course and another, never of the others among themselves: only this one is named. */}
        {excluded
          .filter(({ onSite }) => onSite)
          .map(({ id, name }) => (
            <li data-excluded="" key={id}>
              <Link href={`/course/${id}`} prefetch={false}>
                <b>{id}</b>
              </Link>
              <span>{name}</span>
              <strong>Can’t count in the same degree as {course.id}</strong>
            </li>
          ))}
        {closest.map(({ id, words }) => (
          <li key={id}>
            <Link href={`/course/${id}`} prefetch={false}>
              <b>{id}</b>
            </Link>
            <span>{listedById.get(id)?.name}</span>
            <small>Shares the words {joinWords(words)}</small>
            <FitNote id={id} />
          </li>
        ))}
      </ul>
      {gone.length > 0 ? (
        <p className="close-gone">
          {joinWords(gone.map(({ id, name }) => (name ? `${id} ${name}` : id)))}{" "}
          can’t count in the same degree as {course.id}.{" "}
          {gone.length === 1 ? "It isn’t" : "They aren’t"} given in terms 7 to
          9.
        </p>
      ) : null}
      {closest.length > 0 ? (
        <Link
          className="text-link"
          href={compareHref([course.id, ...closest.map(({ id }) => id)])}
          prefetch={false}
        >
          Compare {course.id} with {joinWords(closest.map(({ id }) => id))}
        </Link>
      ) : null}
    </section>
  );
}

/** A text with the courses it names as links. */
const Named = ({
  named,
  text,
  whole,
}: {
  named: ListedCourse[];
  text: string;
  /** The text this is a line of. */
  whole: string;
}) =>
  splitNamed(text, named, whole).map(({ id, words }, index) =>
    id ? (
      <Link
        className="named"
        href={`/course/${id}`}
        // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text
        key={index}
        prefetch={false}
      >
        {words}
      </Link>
    ) : (
      words
    )
  );

function LongText({ lead, text: typed }: { lead?: boolean; text: string }) {
  const text = joinLines(typed);
  const first = lead ? leadOf(text) : "";
  const [start, rest] = splitText(text.slice(first.length));
  return (
    <div className="course-text" lang={languageOf(text)}>
      <OnlySwedish text={text} />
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

function Contents({
  children,
  course,
  details: { literature, outcomes, swedish = [], teaching },
}: {
  children: ReactNode;
  course: CatalogueCourse;
  details: CourseDetails;
}) {
  const { content, entryRequirements } = course;
  const texts = [
    { text: entryRequirements, title: "Entry requirements" },
    {
      text: noticeOf(course.specificInformation),
      title: "Note from the university",
    },
  ].filter((one): one is { text: string; title: string } => Boolean(one.text));
  return (
    <>
      {content ? (
        <section className="course-part">
          <h2>What it is about</h2>
          <LongText lead text={content} />
        </section>
      ) : null}
      {children}
      {texts.map(({ text, title }) => (
        <section className="course-part" key={title}>
          <h2>{title}</h2>
          <LongText text={text} />
        </section>
      ))}
      <div className="course-folds">
        {outcomes.intro || outcomes.points.length > 0 ? (
          <Fold
            isSwedish={swedish.includes("outcomes")}
            title="What you can do afterwards"
          >
            {outcomes.intro ? <Lines text={joinLines(outcomes.intro)} /> : null}
            {outcomes.points.length > 0 ? (
              <ul>
                {outcomes.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : null}
          </Fold>
        ) : null}
        {teaching ? (
          <Fold
            isSwedish={swedish.includes("teaching")}
            title="How it is taught"
          >
            <Lines text={teaching} />
          </Fold>
        ) : null}
        {literature.length > 0 ? (
          <Fold
            isSwedish={swedish.includes("literature")}
            title="What you read"
          >
            <ul>
              {literature.map(({ author, note, title, year }) => (
                <li key={`${author}${title}${year}`}>
                  <cite>{title}</cite>
                  {[author, year, note].filter(Boolean).map((part) => (
                    <Fragment key={part}>, {part}</Fragment>
                  ))}
                </li>
              ))}
            </ul>
          </Fold>
        ) : null}
      </div>
    </>
  );
}

const Fold = ({
  children,
  isSwedish,
  title,
}: {
  children: ReactNode;
  isSwedish: boolean;
  title: string;
}) => (
  <details className="course-fold">
    <summary>
      <h2>{title}</h2>
    </summary>
    {isSwedish ? (
      <p className="fold-note">The university has this only in Swedish.</p>
    ) : null}
    <div className="course-text" lang={isSwedish ? "sv" : undefined}>
      {children}
    </div>
  </details>
);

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
  const [first, ...rest] = specialisations;
  // "Elective courses for students with …" is a group's own name
  if (rest.length === 0 && first?.startsWith(partInWords(ecv))) {
    return first;
  }
  if (first) {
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

function Programmes({
  courseId,
  rows,
}: {
  courseId: string;
  rows: ProgrammeRow[];
}) {
  const rules = getRulesNaming(courseId);
  const names = Object.fromEntries(
    findListed(
      rules
        .flatMap(({ en }) => en.match(CODES) ?? [])
        .filter((id) => id !== courseId)
    ).map(({ id, name }) => [id, name])
  );
  return (
    <section className="course-part">
      <h2>
        {rows.length === 1
          ? "In one programme’s plan"
          : `In ${rows.length} programmes’ plans`}
      </h2>
      <OwnFirst
        rows={joinAlike(rows).map((row) => ({
          codes: row.programmes.map(({ code }) => code),
          row: (
            <ProgrammeLine
              key={row.programmes[0].code}
              names={names}
              row={row}
              rules={rules}
            />
          ),
        }))}
      >
        <p className="course-lead">{sumUpProgrammes(rows)}</p>
      </OwnFirst>
    </section>
  );
}

const CODES = /\b[A-Z]{3,4}\d{2,3}\b/g;

/** What the course is in one programme, or in several where it is the same, with the degree rules there that name it. */
function ProgrammeLine({
  names,
  row: { isMaster, notes, parts, programmes, terms },
  rules,
}: {
  names: Record<string, string>;
  row: JoinedRow;
  rules: CourseRule[];
}) {
  const own = rules.flatMap((rule) => {
    const by = rule.programmes.filter(({ code }) =>
      programmes.some((one) => one.code === code)
    );
    return by.length > 0 ? [{ ...rule, programmes: by }] : [];
  });
  return (
    <li>
      <div className="course-programmes-part">
        {parts.map((part, index) => (
          <p data-ecv={part.ecv} key={part.ecv}>
            {partText(
              part,
              parts
                .slice(0, index)
                .some(({ specialisations }) => specialisations.length > 0)
            )}
            {parts.length === 1 ? `, ${termsInWords(terms, isMaster)}` : null}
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
        {own.map(({ en, programmes: by, sv }) => (
          <div className="course-programmes-rule" key={sv}>
            <p>
              <b>Degree rule</b> <RuleWords courses={names} text={en} />
            </p>
            <details>
              <summary>In Swedish, as the university writes it</summary>
              <p lang="sv">{sv}</p>
              <p>
                On Studieinfo:{" "}
                {by.map(({ code, url }, index) => (
                  <Fragment key={code}>
                    {index > 0 ? ", " : null}
                    <a href={url}>{code}</a>
                  </Fragment>
                ))}
              </p>
            </details>
          </div>
        ))}
      </div>
    </li>
  );
}

const countCourses = createCounter(
  listedCourses,
  catalogue.programmes.map(({ code }) => code)
);

/** The gaps a course leaves in its term, each with one of the courses that could stand there and the way to the others. */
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
  /** All the courses that are given then, for the same place. */
  const allAt = (block: StudyBlock, period: StudyPeriod, named?: string) => {
    const query = {
      ...EMPTY_QUERY,
      block,
      campus: offering.campus,
      period,
      term: offering.term,
    };
    return {
      counts: countCourses(query, named),
      // Of every programme, whichever the visitor has chosen: as many as this says
      href: `/courses?${writeQuery(query)}&all=1`,
    };
  };
  // Where no course for the same students fits, the way to all of them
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
    ).map((block) => ({ ...allAt(block, period), block, period }))
  );
  return (
    <details className="course-part course-fold beside-part">
      <summary>
        <h2>
          What fits beside it{" "}
          <span>
            in term{"\u00a0"}
            {term}
          </span>
        </h2>
      </summary>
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
            <span>Block </span>
            {block}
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
          {open.map(({ block, counts, href, period }) => (
            <li
              key={`${period}-${block}-others`}
              style={{ gridColumn: period, gridRow: block }}
            >
              <AtThisTime counts={counts} href={href} />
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
              {STUDY_PERIODS.filter((one) => span === 2 || one === period).map(
                (one) => (
                  <AtThisTime
                    {...allAt(block, one, id)}
                    isMore
                    key={one}
                    period={span === 2 ? one : undefined}
                  />
                )
              )}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

function Facts({ course }: { course: CatalogueCourse }) {
  const facts = [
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
