"use client";

import Link from "next/link";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { joinWords } from "@/components/plan/places";
import { ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { type NamedSpecialisation, sayName } from "@/lib/course-page";
import { saveWalk } from "@/lib/course-walk";
import {
  countCourses,
  isFor,
  isMust,
  layTerm,
  listTerm,
  type PlannedCourse,
  restOfTime,
  type ScheduleRow,
  specialPart,
} from "@/lib/programme-page";
import type { StudyTerm } from "@/types/course";

interface Term {
  /** The student's own number: 1 to 3 in a master's programme. */
  number: number;
  /** "autumn 2027" */
  season: string;
  term: StudyTerm;
}

/** Every course of a programme at its time: first as a drawing, then by name. One specialisation can be picked out. */
export function ProgrammePlan({
  children,
  code,
  courses,
  name,
  specialisations,
  terms,
}: {
  /** The page's heading, which stands beside the button that this part keeps up to date. */
  children: ReactNode;
  code: string;
  courses: PlannedCourse[];
  name: string;
  specialisations: NamedSpecialisation[];
  terms: Term[];
}) {
  /** One of each kind, where the programme has two kinds. */
  const [chosen, setChosen] = useState<string[]>([]);
  const groups = groupSpecialisations(specialisations);
  const chosenName = joinWords(
    specialisations.filter((one) => chosen.includes(one.code)).map(sayName)
  );
  // The planner looks for one at a time: with two chosen it opens with the programme alone
  const [only] = chosen.length === 1 ? chosen : [];
  const shown = useMemo(
    () => courses.filter((course) => isFor(course, chosen)),
    [chosen, courses]
  );
  const planner = `/courses?programme=${code}${only ? `&spec=${only}` : ""}`;
  const musts = shown.filter((course) => isMust(course, chosen));
  const [first, last] = [terms[0].number, terms.at(-1)?.number];

  return (
    <>
      <header className="degree-head">
        {children}
        <div className="degree-aside">
          <p>
            <b>{countCourses(shown)} courses</b>{" "}
            {chosenName
              ? `for ${chosenName}`
              : `in its plan for terms\u00a0${first}\u00a0${terms.length > 2 ? "to" : "and"}\u00a0${last}`}
          </p>
          <ButtonLink href={planner} prefetch={false}>
            {chosen.length > 1
              ? "Plan with this programme"
              : "Plan with these courses"}
          </ButtonLink>
        </div>
      </header>

      <div
        className="degree-drawing"
        data-choice={specialisations.length > 0 ? "" : undefined}
      >
        {specialisations.length > 0 ? (
          <div className="degree-choices">
            {groups.map(({ any, legend, options }) => {
              const own =
                options.find(({ code: one }) => chosen.includes(one))?.code ??
                "";
              const choose = (one: string) =>
                setChosen([
                  ...chosen.filter((other) => other !== own),
                  ...(one ? [one] : []),
                ]);
              return (
                <Fragment key={legend}>
                  <fieldset className="degree-choice">
                    <legend>{legend}</legend>
                    {[{ code: "", name: any }, ...options].map((one) => (
                      <label key={one.code}>
                        <input
                          checked={one.code === own}
                          className="sr-only"
                          name={legend}
                          onChange={() => choose(one.code)}
                          type="radio"
                        />
                        {one.name}
                      </label>
                    ))}
                  </fieldset>
                  {/* A phone has no room for the names beside the drawing, or above it */}
                  <Select
                    any={any}
                    className="degree-list"
                    label={legend}
                    onChange={(one) => choose(one ?? "")}
                    options={options.map((one) => ({
                      label: one.name,
                      value: one.code,
                    }))}
                    value={own || null}
                  />
                </Fragment>
              );
            })}
          </div>
        ) : null}
        <div className="degree-terms">
          {terms.map(({ number, term }) => (
            <TermDrawing
              chosen={chosen}
              courses={courses.filter((course) => course.term === term)}
              key={term}
              number={number}
            />
          ))}
        </div>
        <p className="degree-key">
          Every line is a course at the time it takes: blocks 1 to 4 downwards,
          the two periods side by side. Outlined ones are on grundnivå. Thick
          ones are compulsory
          {chosenName ? ` for ${chosenName}` : " for everybody"}.
        </p>
        <p aria-live="polite" className="sr-only">
          {chosenName
            ? `${chosenName}: ${countCourses(shown)} courses, ${
                musts.length > 0
                  ? `compulsory ${joinWords(musts.map(({ id }) => id))}`
                  : "none compulsory"
              }`
            : ""}
        </p>
      </div>

      {terms.map((term, index) => (
        <TermNames
          chosen={chosen}
          courses={shown.filter((course) => course.term === term.term)}
          isFirst={index === 0}
          key={term.term}
          onOpen={(list) =>
            saveWalk({
              from: `/programme/${code}#${list.id}`,
              ids: listIds(list),
              label: `${name}, term ${term.number}`,
            })
          }
          specialisations={specialisations}
          term={term}
        />
      ))}
    </>
  );
}

/** The courses of a term in the order they stand there, each once. */
const listIds = (list: Element) => [
  ...new Set(
    [...list.querySelectorAll('a[href^="/course/"]')].map(
      (link) => link.getAttribute("href")?.split("/").pop() ?? ""
    )
  ),
];

const groupSpecialisations = (specialisations: NamedSpecialisation[]) => {
  // The technical specialisation is chosen first
  const kinds = [...new Set(specialisations.map(({ kind }) => kind))].sort(
    (a, b) => (b ?? "").localeCompare(a ?? "")
  );
  return kinds.map((kind) => {
    const options = specialisations.filter((one) => one.kind === kind);
    return {
      any: kind ? "Not chosen" : "All courses",
      legend: kind
        ? `${kind[0].toUpperCase()}${kind.slice(1)}`
        : `${options.length} specialisation${options.length === 1 ? "" : "s"}`,
      options,
    };
  });
};

const PLACES = [
  { key: "both", name: "Both periods", period: 1 },
  { key: "first", name: "Period 1", period: 1 },
  { key: "second", name: "Period 2", period: 2 },
] as const;

function TermDrawing({
  chosen,
  courses,
  number,
}: {
  chosen: string[];
  courses: PlannedCourse[];
  number: number;
}) {
  const count = countCourses(courses.filter((one) => isFor(one, chosen)));
  return (
    <a className="degree-term" href={`#term-${number}`}>
      <span className="degree-term-name">
        <b>Term {number}</b>{" "}
        <span>
          {count} {count === 1 ? "course" : "courses"}
        </span>
      </span>
      {layTerm(courses).map((row) => (
        <span aria-hidden="true" className="degree-row" key={row.block}>
          <span className="degree-block">{row.block}</span>
          {PLACES.map(({ key }) => (
            <span className="degree-lines" data-place={key} key={key}>
              {row[key].map((course) => (
                <i
                  data-kind={course.isAdvanced ? "solid" : "open"}
                  data-must={isMust(course, chosen) ? "" : undefined}
                  data-out={isFor(course, chosen) ? undefined : ""}
                  key={`${course.id}-${Object.keys(course.periods)}`}
                >
                  {isMust(course, chosen) ? course.id : null}
                </i>
              ))}
            </span>
          ))}
        </span>
      ))}
    </a>
  );
}

function TermNames({
  chosen,
  courses,
  isFirst,
  onOpen,
  specialisations,
  term: { number, season },
}: {
  chosen: string[];
  courses: PlannedCourse[];
  /** Its first block stands open on a phone too, so that a visitor meets names and not only folds. */
  isFirst: boolean;
  /** Gets the term's section. */
  onOpen: (list: Element) => void;
  specialisations: NamedSpecialisation[];
  term: Term;
}) {
  const { loose, rows } = listTerm(courses);
  const lists = { chosen, onOpen, specialisations };
  return (
    <section className="names" id={`term-${number}`}>
      <h2>
        Term {number} <span>{season}</span>
      </h2>
      {courses.length === 0 ? (
        <p>None of its courses are in this term.</p>
      ) : null}
      {rows.map((row, index) => (
        <NamesRow
          isOpen={isFirst && index === 0}
          key={row.block}
          row={row}
          {...lists}
        />
      ))}
      {loose.length > 0 ? (
        <details className="names-row">
          <summary>
            <h3>No set block</h3> <span>{countInWords(loose)}</span>
          </summary>
          <h3 className="names-title">No set block</h3>
          <Names block={null} courses={loose} period={1} {...lists} />
        </details>
      ) : null}
    </section>
  );
}

const countInWords = ({ length }: unknown[]) =>
  `${length} ${length === 1 ? "course" : "courses"}`;

interface Lists {
  chosen: string[];
  onOpen: (list: Element) => void;
  specialisations: NamedSpecialisation[];
}

/** One block of a term. On a phone it is folded, and says how much there is in it. */
function NamesRow({
  isOpen,
  row,
  ...lists
}: Lists & { isOpen: boolean; row: ScheduleRow }) {
  const title = row.block ? `Block ${row.block}` : "Whole days";
  return (
    <details className="names-row" open={isOpen}>
      <summary>
        <h3>{title}</h3>{" "}
        <span>{countInWords([...row.both, ...row.first, ...row.second])}</span>
      </summary>
      <h3 className="names-title">{title}</h3>
      {PLACES.map(({ key, name, period }) =>
        row[key].length > 0 ? (
          <div className="names-place" data-place={key} key={key}>
            <h4>{name}</h4>
            <Names
              block={row.block}
              courses={row[key]}
              period={period}
              {...lists}
            />
          </div>
        ) : null
      )}
    </details>
  );
}

function Names({
  block,
  chosen,
  courses,
  onOpen,
  period,
  specialisations,
}: Lists & {
  block: number | null;
  courses: PlannedCourse[];
  period: 1 | 2;
}) {
  return (
    <ul>
      {courses.map((course) => {
        const notes = [
          specialPart(
            course,
            chosen.length > 0
              ? specialisations.filter(({ code }) => chosen.includes(code))
              : specialisations
          ),
          restOfTime(course, period, block),
        ].filter(Boolean);
        return (
          <li key={`${course.id}-${Object.keys(course.periods)}`}>
            <Link
              data-must={isMust(course, chosen) ? "" : undefined}
              href={`/course/${course.id}`}
              onClick={({ currentTarget }) => {
                const list = currentTarget.closest(".names");
                if (list) {
                  onOpen(list);
                }
              }}
              prefetch={false}
            >
              <b>{course.id}</b> <span>{course.name}</span>
            </Link>
            {notes.length > 0 ? <small>{notes.join("; ")}</small> : null}
          </li>
        );
      })}
    </ul>
  );
}
