"use client";

import { FadersHorizontalIcon } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { setLaunch } from "@/components/plan/flight";
import type { Place } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { PlanQuestions } from "@/components/plan/plan-questions";
import { PlanStrip, showList } from "@/components/plan/plan-strip";
import { usePlaceCounts } from "@/components/plan/use-plan-places";
import { useIsWide } from "@/components/plan/use-wide";
import { Sheet } from "@/components/ui/sheet";
import { keepQuiet } from "@/components/ui/toast";
import { doCoursesConflict } from "@/lib/course-conflict-utils";
import { COMMON_GOALS, type PlanGoals } from "@/lib/plan-goals";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  type LeftOutProgramme,
  shortenProgramme,
} from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Course, ListedCourse } from "@/types/course";
import { listFilters } from "./active-filters";
import { WaitingRows } from "./course-list";
import { CourseSheet } from "./course-sheet";
import { EarlyHead } from "./early-choice";
import { type FilterOptions, Filters } from "./filters";
import { ProgrammeChoice, type ProgrammeOption } from "./programme-choice";
import { Results } from "./results";
import { SearchField } from "./search-field";
import { useCatalogue } from "./use-catalogue";
import "./courses.css";

// `loading` gives a boundary: without it React can finish nothing on the page until the script is here, and every
// letter typed meanwhile is lost. If the script never comes, the page goes on without these.
const FilterSelects = dynamic(
  () =>
    import("./filter-selects").then(
      (module) => module.FilterSelects,
      () => () => null
    ),
  { loading: () => null }
);

export function Catalogue({
  firstCourses,
  goals,
  leftOut,
  options,
  programmes,
  terms,
  total,
}: {
  /** Real courses for the page before any script has run. */
  firstCourses: ListedCourse[];
  /** What each programme's degree asks of the courses. */
  goals: Record<string, PlanGoals>;
  leftOut: LeftOutProgramme[];
  options: FilterOptions;
  programmes: ProgrammeOption[];
  terms: Record<MasterProgramTerm, string>;
  total: number;
}) {
  const planning = usePlan();
  const { coursesFailed, plan, retryCourses } = planning;
  const catalogue = useCatalogue(programmes, leftOut);
  const isWide = useIsWide();
  const {
    change,
    choosePlace,
    chooseProgramme,
    countWith,
    fits,
    found,
    isDecided,
    isMaybe,
    query,
    setFits,
  } = catalogue;
  const counts = usePlaceCounts();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [openSheet, setOpenSheet] = useState<"filters" | "programme" | null>(
    null
  );

  const programme = programmes.find(({ code }) => code === query.programme);
  const nameTerm = (term: MasterProgramTerm) =>
    termNumber(term, programme?.kind);
  const filterCount =
    listFilters(query, programme, nameTerm).length + (fits ? 1 : 0);
  const isEverything =
    !(programme || query.text.trim() || catalogue.sort || isMaybe) &&
    filterCount === 0;
  const hasPlan =
    plan !== null && Object.values(plan.terms).some((term) => term.length > 0);

  const { block, period, term } = query;
  const selected = useMemo(
    () => (term && period && block ? ({ block, period, term } as Place) : null),
    [block, period, term]
  );

  const latest = useRef(planning);
  latest.current = planning;
  const wantedTerm = useRef(term);
  wantedTerm.current = term;
  const toggle = useCallback(
    (course: ListedCourse, row: HTMLElement | null) => {
      const { add, remove, termOf } = latest.current;
      const wanted = wantedTerm.current;
      if (termOf(course.id)) {
        keepQuiet();
        remove(course.id);
        return;
      }
      const isSwap = Object.values(latest.current.plan?.terms ?? {}).some(
        (inTerm) => inTerm.some((other) => doCoursesConflict(course, other))
      );
      if (!isSwap) {
        // A swap takes a course out too, and only the message says so and can undo it.
        keepQuiet();
      }
      setLaunch(course.id, row?.querySelector(".figure"));
      add(course, wanted ?? undefined);
    },
    []
  );

  const choose = (code: string | null) => {
    const wasOnPage = !(openSheet || isDecided);
    const commit = () => {
      chooseProgramme(code);
      setOpenSheet(null);
    };
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (wasOnPage && !isCalm && document.startViewTransition) {
      // The name you press becomes the heading of its list.
      const name = document.querySelector<HTMLElement>(
        `.programme[href$="${code}"] .programme-name`
      );
      name?.style.setProperty("view-transition-name", "programme");
      document.startViewTransition(() => {
        name?.style.removeProperty("view-transition-name");
        flushSync(commit);
        showList(true);
      });
    } else {
      commit();
      requestAnimationFrame(() => showList(true));
    }
  };

  /** The list a course stands in, to walk through on the courses' own pages. */
  const findList = (id: string) => {
    const lists = [
      {
        courses: isDecided ? found : null,
        label:
          [
            query.text.trim() && `“${query.text.trim()}”`,
            isMaybe && "Maybe",
            ...listFilters(query, programme, nameTerm).map(
              ({ label }) => label
            ),
            fits && "Fits my plan",
          ]
            .filter(Boolean)
            .join(", ") ||
          (programme ? shortenProgramme(programme.name) : "All courses"),
      },
      { courses: catalogue.elsewhere, label: "Outside your programme" },
      {
        courses: isDecided ? null : firstCourses,
        label: "Courses that many programmes share",
      },
    ];
    return lists.find(({ courses }) =>
      courses?.some((course) => course.id === id)
    );
  };

  const list = {
    isMaybeList: isMaybe,
    onOpen: setOpenCourse,
    onToggle: toggle,
    programme,
    showsHours: catalogue.sort === "hours",
    specialisation: query.specialisation,
    term,
  };

  return (
    <>
      <PlanStrip
        counts={counts}
        goals={(programme && goals[programme.code]) || COMMON_GOALS}
        kind={programme?.kind}
        onCourse={setOpenCourse}
        onPlace={choosePlace}
        selected={selected}
        terms={terms}
      >
        <SearchField
          onChange={(next) => change({ text: next })}
          text={query.text}
        />
        <button
          className="filter-button"
          onClick={() => setOpenSheet("filters")}
          type="button"
        >
          <FadersHorizontalIcon aria-hidden="true" size={20} weight="bold" />
          <span className="filter-word">Filters</span>
          {filterCount > 0 ? (
            <b>
              {filterCount}
              <span className="sr-only"> in use</span>
            </b>
          ) : null}
        </button>
        <div
          className="filter-selects"
          data-count={programme?.specialisations.length ? 3 : 2}
        >
          {isWide ? (
            <FilterSelects
              countWith={countWith}
              onChange={change}
              options={options}
              programme={programme}
              query={query}
            />
          ) : null}
        </div>
      </PlanStrip>

      <div
        className="wrap browse"
        data-back={catalogue.isBack ? "" : undefined}
        id="courses"
      >
        {coursesFailed ? (
          <p className="notice">
            The course list didn’t load. Your plan is safe.{" "}
            <button className="text-link" onClick={retryCourses} type="button">
              Try again
            </button>
          </p>
        ) : null}

        <noscript>
          <Link className="text-link" href="/courses/all">
            All {total} courses by name
          </Link>
        </noscript>
        {isDecided ? null : <EarlyHead programmes={programmes} />}
        <Results
          catalogue={catalogue}
          choice={
            isDecided
              ? null
              : {
                  after: (
                    <a
                      className="text-link"
                      href="/courses/all"
                      onClick={(event) => {
                        event.preventDefault();
                        choose(null);
                      }}
                    >
                      Show all {total} courses
                    </a>
                  ),
                  before: (
                    <>
                      <div className="list-title">
                        <h2 id="which">Which programme are you in?</h2>
                        <button
                          className="text-link"
                          onClick={() => choose(null)}
                          type="button"
                        >
                          All {total} courses
                        </button>
                      </div>
                      <ProgrammeChoice
                        chosen={null}
                        leftOut={leftOut}
                        onChoose={choose}
                        programmes={programmes}
                      />
                      <div className="elsewhere">
                        <h3>Courses that many programmes share</h3>
                      </div>
                    </>
                  ),
                }
          }
          counts={counts}
          leftOut={leftOut}
          list={list}
          nameTerm={nameTerm}
          onChangeProgramme={() => setOpenSheet("programme")}
          onChoose={choose}
          programmes={programmes}
          selected={selected}
          waiting={isEverything ? firstCourses : null}
        />
        <div className="early-rows">
          <WaitingRows />
        </div>
      </div>

      <Sheet
        footer={
          <button
            className="button"
            onClick={() => {
              setOpenSheet(null);
              showList();
            }}
            type="button"
          >
            Show {found?.length ?? ""}{" "}
            {found?.length === 1 ? "course" : "courses"}
          </button>
        }
        onClose={() => setOpenSheet(null)}
        open={openSheet === "filters"}
        title="Filters"
      >
        <Filters
          countWith={countWith}
          fits={hasPlan ? fits : null}
          nameTerm={nameTerm}
          onChange={change}
          onFits={setFits}
          options={options}
          programme={programme}
          query={query}
        />
      </Sheet>
      <Sheet
        footer={
          query.programme ? (
            <button
              className="button button-quiet"
              onClick={() => choose(null)}
              type="button"
            >
              All {total} courses
            </button>
          ) : null
        }
        onClose={() => setOpenSheet(null)}
        open={openSheet === "programme"}
        title="Your programme"
      >
        <ProgrammeChoice
          chosen={query.programme}
          leftOut={leftOut}
          onChoose={choose}
          programmes={programmes}
        />
      </Sheet>
      <CourseSheet
        course={openCourse}
        findList={findList}
        onClose={() => setOpenCourse(null)}
        programmes={programmes}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </>
  );
}
