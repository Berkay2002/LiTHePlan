"use client";

import {
  FadersHorizontalIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { setLaunch } from "@/components/plan/flight";
import { findFreeTerms, type Place } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { PlanQuestions, takenPlaces } from "@/components/plan/plan-questions";
import { PlanStrip, showList } from "@/components/plan/plan-strip";
import { usePlaceCounts } from "@/components/plan/use-plan-places";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { keepQuiet } from "@/components/ui/toast";
import {
  type CourseQuery,
  countFilters,
  EMPTY_QUERY,
  findCourses,
  readQuery,
  writeQuery,
} from "@/lib/course-query";
import { findFits } from "@/lib/plan-checks";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Course, ListedCourse } from "@/types/course";
import type { StudentProfile } from "@/types/profile";
import { CourseRow } from "./course-row";
import { CourseSheet } from "./course-sheet";
import { type FilterOptions, Filters } from "./filters";

/** The address is read here, apart from the rest, so that the page itself can be built with its first courses. */
function Address({ onRead }: { onRead: (params: URLSearchParams) => void }) {
  const params = useSearchParams();
  useEffect(() => {
    onRead(new URLSearchParams(params));
  }, [params, onRead]);
  return null;
}

const describePlace = (query: CourseQuery) =>
  [
    query.term && `term ${query.term}`,
    query.period && `period ${query.period}`,
    query.block && `block ${query.block}`,
  ]
    .filter(Boolean)
    .join(", ");

function describeResult(count: number, query: CourseQuery, fits: boolean) {
  const what = [
    query.level === "avancerad nivå" && "on avancerad nivå",
    query.level === "grundnivå" && "on grundnivå",
    query.huvudomrade && `in ${query.huvudomrade}`,
    query.campus && `in ${query.campus}`,
  ].filter(Boolean);
  const place = describePlace(query);
  const noun = count === 1 ? "course" : "courses";
  const verb = count === 1 ? "fits" : "fit";
  const where = place && `${fits ? "" : "in "}${place}`;
  return [
    noun,
    ...what,
    fits && verb,
    where || (fits && "your plan"),
    query.text.trim() && `for “${query.text.trim()}”`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Catalogue({
  firstCourses,
  options,
  terms,
  total,
}: {
  /** Real rows for the page before any script has run. */
  firstCourses: ListedCourse[];
  options: FilterOptions;
  terms: Record<MasterProgramTerm, string>;
  total: number;
}) {
  const planning = usePlan();
  const {
    courses,
    coursesFailed,
    issues,
    plan,
    programme,
    retryCourses,
    setProgramme,
    termOf,
  } = planning;
  const [filters, setFilters] = useState<CourseQuery>(EMPTY_QUERY);
  /** The plan as it was when "fits my plan" was turned on, so that adding a course doesn't empty the list. */
  const [fitsWith, setFitsWith] = useState<StudentProfile | "latest" | null>(
    null
  );
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [areFiltersOpen, setAreFiltersOpen] = useState(false);
  const isAddressRead = useRef(false);
  const counts = usePlaceCounts();

  const query = useMemo(
    () => ({ ...filters, programme }),
    [filters, programme]
  );
  const sought = useDeferredValue(query);
  const fits = fitsWith !== null;

  const readAddress = useCallback(
    (params: URLSearchParams) => {
      if (isAddressRead.current) {
        return;
      }
      isAddressRead.current = true;
      const wanted = readQuery(params);
      setFilters(wanted);
      setFitsWith(params.has("fits") ? "latest" : null);
      if (wanted.programme) {
        setProgramme(wanted.programme);
      }
    },
    [setProgramme]
  );

  useEffect(() => {
    if (!isAddressRead.current) {
      return;
    }
    const timer = setTimeout(() => {
      const params = writeQuery(query);
      const demo = new URLSearchParams(window.location.search).get("demo");
      if (fits) {
        params.set("fits", "1");
      }
      if (demo) {
        params.set("demo", demo);
      }
      const search = params.toString();
      window.history.replaceState(null, "", search ? `/?${search}` : "/");
    }, 300);
    return () => clearTimeout(timer);
  }, [query, fits]);

  // "latest" becomes the plan itself as soon as there is one.
  if (fitsWith === "latest" && plan && courses) {
    setFitsWith(plan);
  }

  /** Every search on the page goes through here, so that the figures and the list always agree. */
  const search = useMemo(() => {
    if (!courses) {
      return null;
    }
    const all = [...courses.values()];
    const free =
      fitsWith && fitsWith !== "latest" ? findFreeTerms(fitsWith, all) : null;
    // What is already in the plan isn't counted in its open places either.
    if (free && fitsWith && fitsWith !== "latest") {
      for (const { id } of Object.values(fitsWith.terms).flat()) {
        free.delete(id);
      }
    }
    return (wanted: CourseQuery) =>
      findCourses(all, wanted).filter(({ id }) => {
        const freeIn = free?.get(id);
        return (
          !free ||
          (wanted.term ? freeIn?.includes(wanted.term) : freeIn?.length)
        );
      });
  }, [courses, fitsWith]);

  const found = useMemo(
    () => search?.(sought) ?? firstCourses,
    [search, sought, firstCourses]
  );
  const placeCounts = useMemo(
    () =>
      search &&
      new Map(
        STUDY_PERIODS.flatMap((period) =>
          STUDY_BLOCKS.map((block) => [
            `${period}-${block}`,
            search({ ...sought, block, period }).length,
          ])
        )
      ),
    [search, sought]
  );
  const countAt = (period: StudyPeriod, block: StudyBlock) =>
    placeCounts?.get(`${period}-${block}`) ?? null;

  const count = courses ? found.length : total;
  const filterCount = countFilters(query) + (fits ? 1 : 0);

  const taken = useMemo(
    () =>
      Object.fromEntries(
        MASTER_PROGRAM_TERMS.map((term) => [
          term,
          plan ? takenPlaces(plan.terms[term], term) : "",
        ])
      ),
    [plan]
  );

  const change = useCallback((next: Partial<CourseQuery>) => {
    setFilters((before) => ({ ...before, ...next }));
    setFitsWith((before) => before && "latest");
  }, []);

  const choosePlace = useCallback((place: Place) => {
    setFilters({ ...EMPTY_QUERY, ...place });
    setFitsWith("latest");
    showList();
  }, []);

  const reset = () => {
    setFilters(EMPTY_QUERY);
    setFitsWith(null);
  };

  const latest = useRef(planning);
  latest.current = planning;
  const wantedTerm = useRef(query.term);
  wantedTerm.current = query.term;
  const toggle = useCallback(
    (course: ListedCourse, row: HTMLElement | null) => {
      const { add, remove, termOf: findTerm } = latest.current;
      keepQuiet();
      if (findTerm(course.id)) {
        remove(course.id);
      } else {
        setLaunch(course.id, row?.querySelector(".figure"));
        add(course, wantedTerm.current ?? undefined);
      }
    },
    []
  );

  const selected =
    query.term && query.period && query.block
      ? ({
          block: query.block,
          period: query.period,
          term: query.term,
        } as Place)
      : null;

  const sentence = describeResult(count, query, fits);

  return (
    <>
      <Suspense>
        <Address onRead={readAddress} />
      </Suspense>
      <PlanStrip
        counts={counts}
        kind={options.programmes.find(({ code }) => code === programme)?.kind}
        onCourse={setOpenCourse}
        onPlace={choosePlace}
        selected={selected}
        terms={terms}
      >
        <label className="search-field">
          <MagnifyingGlassIcon aria-hidden="true" size={20} weight="bold" />
          <input
            aria-label="Search courses"
            autoComplete="off"
            enterKeyHint="search"
            id="search"
            onChange={(event) => change({ text: event.target.value })}
            placeholder="Code, name or subject"
            type="search"
            value={filters.text}
          />
          {filters.text ? (
            <button
              aria-label="Clear the search"
              className="icon-button"
              onClick={() => change({ text: "" })}
              type="button"
            >
              <XIcon size={18} weight="bold" />
            </button>
          ) : null}
        </label>
        <button
          className="filter-button"
          onClick={() => setAreFiltersOpen(true)}
          type="button"
        >
          <FadersHorizontalIcon aria-hidden="true" size={20} weight="bold" />
          <span className="filter-word">Filters</span>
          {filterCount > 0 ? ` ${filterCount}` : ""}
        </button>
      </PlanStrip>

      <div className="wrap browse" id="courses">
        <Select
          any="All programmes"
          label="Your programme"
          onChange={(code) => {
            setProgramme(code);
            change({ specialisation: null });
          }}
          options={options.programmes.map(({ code, kind, name }) => ({
            group: kind === "master" ? "Master’s programmes" : "Civilingenjör",
            label: name,
            value: code,
          }))}
          value={programme}
        />
        <section aria-label="Courses" className="browse-list">
          <div className="list-head">
            <h2 aria-live="polite">
              <b>{count}</b> {sentence}
            </h2>
            {filterCount > 0 || filters.text ? (
              <button className="text-link" onClick={reset} type="button">
                Show all
              </button>
            ) : (
              <p className="key">
                <span className="key-solid" /> avancerad nivå
                <span className="key-open" /> grundnivå
              </p>
            )}
          </div>
          {coursesFailed ? (
            <p className="notice">
              The rest of the course list didn’t load.{" "}
              <button
                className="text-link"
                onClick={retryCourses}
                type="button"
              >
                Try again
              </button>
            </p>
          ) : null}
          {found.length > 0 ? (
            <ul className="rows">
              {found.map((course) => {
                const inTerm = termOf(course.id);
                const courseFits =
                  plan && !inTerm ? findFits(plan, course) : [];
                const term =
                  inTerm ??
                  query.term ??
                  courseFits.find(({ clashesWith }) => !clashesWith.length)
                    ?.term ??
                  courseFits[0]?.term ??
                  (course.offerings[0].term as MasterProgramTerm);
                return (
                  <CourseRow
                    clashesWith={
                      inTerm
                        ? issues
                            .flatMap((issue) =>
                              issue.type === "clash" &&
                              issue.courseIds.includes(course.id)
                                ? issue.courseIds.filter(
                                    (id) => id !== course.id
                                  )
                                : []
                            )
                            .join(" and ")
                        : (courseFits
                            .find((fit) => fit.term === term)
                            ?.clashesWith.join(" and ") ?? "")
                    }
                    course={course}
                    inTerm={inTerm}
                    key={course.id}
                    onOpen={setOpenCourse}
                    onToggle={toggle}
                    taken={inTerm ? "" : taken[term]}
                    term={term}
                  />
                );
              })}
            </ul>
          ) : (
            <div className="nothing">
              <p>
                {selected
                  ? "Nothing fits this place without a clash."
                  : "No course matches all of this."}
              </p>
              {fits ? (
                <button
                  className="button"
                  onClick={() => setFitsWith(null)}
                  type="button"
                >
                  Include courses that clash
                </button>
              ) : null}
              <button
                className="button button-quiet"
                onClick={reset}
                type="button"
              >
                Show all {total} courses
              </button>
            </div>
          )}
        </section>
      </div>

      <Sheet
        footer={
          <button
            className="button"
            onClick={() => {
              setAreFiltersOpen(false);
              showList();
            }}
            type="button"
          >
            Show {count} {count === 1 ? "course" : "courses"}
          </button>
        }
        onClose={() => setAreFiltersOpen(false)}
        open={areFiltersOpen}
        title="Filters"
      >
        <Filters
          countAt={countAt}
          fits={fits}
          onChange={change}
          onFits={(on) => setFitsWith(on ? "latest" : null)}
          options={options}
          query={query}
        />
      </Sheet>
      <CourseSheet
        course={openCourse}
        onClose={() => setOpenCourse(null)}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </>
  );
}
