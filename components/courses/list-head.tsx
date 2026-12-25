"use client";

import { XIcon } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { joinWords, type Place, placeKey } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { useIsWide } from "@/components/plan/use-wide";
import { Checkbox } from "@/components/ui/checkbox";
import { compareHref, MOST_COMPARED } from "@/lib/compare";
import {
  type CourseQuery,
  type CourseSort,
  EMPTY_QUERY,
  isTooShort,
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

/** The place was filled from this list: what is left in it doesn't fit there any more. */
const isOutdated = (
  filledBy: string[],
  stillFit: number | null,
  count: number | null
) => filledBy.length > 0 && stillFit !== count;

/** What the list holds, and what is asked most: on a phone the term and whether it fits, on a computer nearly all. */
export function ListHead({
  compared,
  corrected,
  count,
  counts,
  countWith,
  fits,
  isMaybe,
  maybeCount,
  nameTerm,
  onChange,
  onChangeProgramme,
  onFits,
  onMaybe,
  onPlace,
  onReset,
  onSort,
  programme,
  query,
  selected,
  sort,
  stillFit,
}: {
  /** The Maybe courses in the list, when it holds nothing else. */
  compared: string[];
  /** What was searched for instead of the words in the field, which nothing has. */
  corrected: string | null;
  /** Null until the course list is here. */
  count: number | null;
  /** How many courses fit in each open place of the plan. */
  counts: ReadonlyMap<string, number> | null;
  countWith: (change: Partial<CourseQuery>) => number | null;
  fits: boolean;
  /** Only the courses marked "Maybe". */
  isMaybe: boolean;
  maybeCount: number;
  nameTerm: (term: MasterProgramTerm) => number;
  onChange: (change: Partial<CourseQuery>) => void;
  onChangeProgramme: () => void;
  onFits: (fits: boolean) => void;
  onMaybe: (isMaybe: boolean) => void;
  onPlace: (place: Place) => void;
  onReset: () => void;
  onSort: (sort: CourseSort | null) => void;
  programme: ProgrammeOption | undefined;
  query: CourseQuery;
  /** The place in the plan the list is about. */
  selected: Place | null;
  sort: CourseSort | null;
  /** How many of the list fit in the plan as it is now. Null when that isn't asked. */
  stillFit: number | null;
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
        <div className="list-what">
          <ListTitle
            compared={compared}
            isMaybe={isMaybe}
            onChange={onChangeProgramme}
            programme={programme}
          />
          <p aria-live="polite" className="list-count">
            {count === null ? (
              !coursesFailed && (
                <span>
                  Loading<span className="sr-only"> the courses</span>
                </span>
              )
            ) : (
              <Count
                corrected={corrected}
                count={count}
                fits={fits}
                stillFit={stillFit ?? count}
                text={text}
              />
            )}
          </p>
        </div>
        {isWide || (isMaybe && maybeCount === 0) ? null : (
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
        <Narrow
          fits={fits && !isOutdated(filledBy, stillFit, count)}
          hasPlan={hasPlan}
          isMaybe={isMaybe}
          maybeCount={maybeCount}
          onFits={onFits}
          onMaybe={onMaybe}
        />
        {isWide ? (
          <SortSelect
            hasProgramme={programme !== undefined && !isMaybe}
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

function ListTitle({
  compared,
  isMaybe,
  onChange,
  programme,
}: {
  compared: string[];
  isMaybe: boolean;
  onChange: () => void;
  programme: ProgrammeOption | undefined;
}) {
  if (isMaybe) {
    return (
      <div className="list-title list-title-short">
        <h2>Maybe</h2>
        {compared.length > 1 ? (
          <Link
            className="text-link"
            href={compareHref(compared)}
            prefetch={false}
          >
            Compare{" "}
            {compared.length > MOST_COMPARED
              ? `the first ${MOST_COMPARED}`
              : "them"}
          </Link>
        ) : null}
      </div>
    );
  }
  return (
    <div className={programme ? "list-title" : "list-title list-title-short"}>
      <h2>{programme ? shortenProgramme(programme.name) : "All programmes"}</h2>
      <button className="text-link" onClick={onChange} type="button">
        {programme ? (
          <>
            Change<span className="sr-only"> programme</span>
          </>
        ) : (
          "Choose your programme"
        )}
      </button>
    </div>
  );
}

/**
 * The two questions about the student's own courses. The second is always there: a line that came with the first course
 * would move the list under the finger.
 */
function Narrow({
  fits,
  hasPlan,
  isMaybe,
  maybeCount,
  onFits,
  onMaybe,
}: {
  fits: boolean;
  hasPlan: boolean;
  isMaybe: boolean;
  maybeCount: number;
  onFits: (fits: boolean) => void;
  onMaybe: (isMaybe: boolean) => void;
}) {
  return (
    <div className="list-mine">
      {hasPlan ? (
        <Checkbox checked={fits} onChange={onFits}>
          Fits my plan
        </Checkbox>
      ) : null}
      <Checkbox checked={isMaybe} onChange={onMaybe}>
        Maybe{maybeCount > 0 ? ` ${maybeCount}` : ""}
      </Checkbox>
    </div>
  );
}

function Count({
  corrected,
  count,
  fits,
  stillFit,
  text,
}: {
  corrected: string | null;
  count: number;
  fits: boolean;
  stillFit: number;
  text: string;
}) {
  if (isTooShort(text)) {
    return <span>Write at least two letters</span>;
  }
  const noun = count === 1 ? "course" : "courses";
  const isLess = fits && stillFit < count;
  const shown = isLess ? stillFit : count;
  const verb = shown === 1 ? "fits" : "fit";
  const words = [
    isLess && `of ${count}`,
    noun,
    isLess && "still",
    fits && verb,
    text && `for “${corrected ?? text}”`,
  ];
  return (
    <>
      <b>{shown}</b>{" "}
      <span>
        {words.filter(Boolean).join(" ")}
        {corrected ? `, as nothing has “${text}”` : null}
      </span>
    </>
  );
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
