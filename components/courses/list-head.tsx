"use client";

import { XIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import { type Place, placeKey } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { Checkbox } from "@/components/ui/checkbox";
import type { CourseQuery } from "@/lib/course-query";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { shortenProgramme } from "@/lib/programme-search";
import {
  getCourseBlocksForPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";
import { type ActiveFilter, listFilters } from "./active-filters";
import type { ProgrammeOption } from "./programme-choice";

const PLACES: Place[] = MASTER_PROGRAM_TERMS.flatMap((term) =>
  STUDY_PERIODS.flatMap((period) =>
    STUDY_BLOCKS.map((block) => ({ block, period, term }))
  )
);

/** What the list holds, and the two questions asked most: which term, and does it fit. */
export function ListHead({
  count,
  counts,
  fits,
  nameTerm,
  onChange,
  onChangeProgramme,
  onFits,
  onPlace,
  onReset,
  programme,
  query,
  selected,
}: {
  /** Null until the course list is here. */
  count: number | null;
  /** How many courses fit in each open place of the plan. */
  counts: ReadonlyMap<string, number> | null;
  fits: boolean;
  nameTerm: (term: MasterProgramTerm) => number;
  onChange: (change: Partial<CourseQuery>) => void;
  onChangeProgramme: () => void;
  onFits: (fits: boolean) => void;
  onPlace: (place: Place) => void;
  onReset: () => void;
  programme: ProgrammeOption | undefined;
  query: CourseQuery;
  /** The place in the plan the list is about. */
  selected: Place | null;
}) {
  const { plan } = usePlan();
  const text = query.text.trim();
  // The term has its own buttons here.
  const filters = listFilters({ ...query, term: null }, programme, nameTerm);
  const hasPlan =
    plan !== null && Object.values(plan.terms).some((term) => term.length > 0);

  const filledBy = useMemo(
    () =>
      selected && plan
        ? plan.terms[selected.term]
            .filter((course) =>
              getCourseBlocksForPeriod(
                course,
                selected.period,
                selected.term
              ).includes(selected.block)
            )
            .map(({ id }) => id)
        : [],
    [plan, selected]
  );
  const next = useMemo(() => {
    if (filledBy.length === 0 || !selected) {
      return;
    }
    const here = PLACES.findIndex(
      (place) => placeKey(place) === placeKey(selected)
    );
    return [...PLACES.slice(here + 1), ...PLACES.slice(0, here)].find((place) =>
      counts?.get(placeKey(place))
    );
  }, [filledBy, selected, counts]);

  return (
    <div className="list-head" data-text={text ? "" : undefined}>
      <div className="list-title">
        <h2>
          {programme ? shortenProgramme(programme.name) : "All programmes"}
        </h2>
        <button className="text-link" onClick={onChangeProgramme} type="button">
          {programme ? "Change" : "Choose yours"}
          <span className="sr-only"> programme</span>
        </button>
      </div>
      <p aria-live="polite" className={count === 0 ? "sr-only" : "list-count"}>
        {count === null ? (
          <span>Loading the courses</span>
        ) : (
          <>
            <b>{count}</b> <span>{describeCount(count, fits, text)}</span>
          </>
        )}
      </p>
      <fieldset className="list-terms">
        <legend>Term</legend>
        {MASTER_PROGRAM_TERMS.map((term) => (
          <button
            aria-label={`Term ${nameTerm(term)}`}
            aria-pressed={query.term === term}
            className="list-term"
            key={term}
            onClick={() =>
              onChange({ term: query.term === term ? null : term })
            }
            type="button"
          >
            {nameTerm(term)}
          </button>
        ))}
      </fieldset>
      {hasPlan ? (
        <Checkbox checked={fits} onChange={onFits}>
          Fits my plan
        </Checkbox>
      ) : null}
      {filters.length > 0 && filledBy.length === 0 ? (
        <FilterList filters={filters} onChange={onChange} onReset={onReset} />
      ) : null}
      {filledBy.length > 0 && selected ? (
        <p className="list-filled">
          <b>
            {filledBy.join(" and ")} {filledBy.length > 1 ? "are" : "is"} in
            this place now.
          </b>
          {next ? (
            <button
              className="text-link"
              onClick={() => onPlace(next)}
              type="button"
            >
              Next open place: term {nameTerm(next.term)}, period {next.period},
              block {next.block}
            </button>
          ) : null}
          <button className="text-link" onClick={onReset} type="button">
            Show all courses
          </button>
        </p>
      ) : null}
    </div>
  );
}

function describeCount(count: number, fits: boolean, text: string) {
  const noun = count === 1 ? "course" : "courses";
  const verb = count === 1 ? "fits" : "fit";
  return [noun, fits && verb, text && `for “${text}”`]
    .filter(Boolean)
    .join(" ");
}

/** What narrows the list; a press takes one away. */
export function FilterList({
  filters,
  onChange,
  onReset,
}: {
  filters: ActiveFilter[];
  onChange: (change: Partial<CourseQuery>) => void;
  onReset: () => void;
}) {
  return (
    <ul aria-label="Filters in use" className="list-filters">
      {filters.map(({ label, without }) => (
        <li key={label}>
          <button onClick={() => onChange(without)} type="button">
            <span className="sr-only">Remove </span>
            {label}
            <XIcon aria-hidden="true" size={14} weight="bold" />
          </button>
        </li>
      ))}
      {filters.length > 1 ? (
        <li>
          <button className="text-link" onClick={onReset} type="button">
            Clear
          </button>
        </li>
      ) : null}
    </ul>
  );
}
