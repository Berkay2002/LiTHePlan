"use client";

import { XIcon } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import { joinWords, type Place, placeKey } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { useIsWide } from "@/components/plan/use-wide";
import { Checkbox } from "@/components/ui/checkbox";
import {
  type CourseQuery,
  type CourseSort,
  EMPTY_QUERY,
} from "@/lib/course-query";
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
import { FilterBar } from "./filter-bar";
import type { ProgrammeOption } from "./programme-choice";

const PLACES: Place[] = MASTER_PROGRAM_TERMS.flatMap((term) =>
  STUDY_PERIODS.flatMap((period) =>
    STUDY_BLOCKS.map((block) => ({ block, period, term }))
  )
);

const SortSelect = dynamic(
  () =>
    import("./filter-selects").then(
      (module) => module.SortSelect,
      () => () => null
    ),
  {
    // As wide as the list that comes, so that a long name breaks where it will stay.
    loading: () => (
      <span aria-hidden="true" className="sort min-h-11 w-52 items-center">
        <span className="field-label">Sort</span>
      </span>
    ),
  }
);

/** What the list holds, and what is asked most: on a phone the term and whether it fits, on a computer nearly all. */
export function ListHead({
  count,
  counts,
  countWith,
  fits,
  nameTerm,
  onChange,
  onChangeProgramme,
  onFits,
  onPlace,
  onReset,
  onSort,
  programme,
  query,
  selected,
  sort,
}: {
  /** Null until the course list is here. */
  count: number | null;
  /** How many courses fit in each open place of the plan. */
  counts: ReadonlyMap<string, number> | null;
  countWith: (change: Partial<CourseQuery>) => number | null;
  fits: boolean;
  nameTerm: (term: MasterProgramTerm) => number;
  onChange: (change: Partial<CourseQuery>) => void;
  onChangeProgramme: () => void;
  onFits: (fits: boolean) => void;
  onPlace: (place: Place) => void;
  onReset: () => void;
  onSort: (sort: CourseSort | null) => void;
  programme: ProgrammeOption | undefined;
  query: CourseQuery;
  /** The place in the plan the list is about. */
  selected: Place | null;
  sort: CourseSort | null;
}) {
  const { coursesFailed, plan } = usePlan();
  const isWide = useIsWide();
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
      <div className="list-top">
        <div className="list-title">
          <h2>
            {programme ? shortenProgramme(programme.name) : "All programmes"}
          </h2>
          <button
            className="text-link"
            onClick={onChangeProgramme}
            type="button"
          >
            {programme ? "Change" : "Choose yours"}
            <span className="sr-only"> programme</span>
          </button>
        </div>
        <p
          aria-live="polite"
          className={count === 0 ? "sr-only" : "list-count"}
        >
          {count === null ? (
            !coursesFailed && <span>Loading the courses</span>
          ) : (
            <>
              <b>{count}</b> <span>{describeCount(count, fits, text)}</span>
            </>
          )}
        </p>
        {isWide ? null : (
          <fieldset className="filter-group filter-numbers list-terms">
            <legend className="sr-only">Term</legend>
            <span aria-hidden="true">Term</span>
            <div className="toggles">
              {MASTER_PROGRAM_TERMS.map((term) => (
                <button
                  aria-label={`Term ${nameTerm(term)}`}
                  aria-pressed={query.term === term}
                  className="toggle"
                  key={term}
                  onClick={() =>
                    onChange({ term: query.term === term ? null : term })
                  }
                  type="button"
                >
                  {nameTerm(term)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {hasPlan ? (
          <Checkbox checked={fits} onChange={onFits}>
            Fits my plan
          </Checkbox>
        ) : null}
        {isWide ? (
          <SortSelect
            hasProgramme={programme !== undefined}
            onChange={onSort}
            sort={sort}
          />
        ) : null}
      </div>
      {isWide ? (
        <FilterBar
          countWith={countWith}
          fits={fits}
          nameTerm={nameTerm}
          onChange={onChange}
          onClear={() => {
            onChange({ ...EMPTY_QUERY, text: query.text });
            onFits(false);
          }}
          query={query}
        />
      ) : null}
      {!isWide && filters.length > 0 && filledBy.length === 0 ? (
        <FilterList filters={filters} onChange={onChange} onReset={onReset} />
      ) : null}
      {filledBy.length > 0 && selected ? (
        <p className="list-filled">
          <b>
            {joinWords(filledBy)} {filledBy.length > 1 ? "are" : "is"} in this
            place now.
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
