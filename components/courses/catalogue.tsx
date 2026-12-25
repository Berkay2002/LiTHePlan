"use client";

import {
  FadersHorizontalIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { setLaunch } from "@/components/plan/flight";
import type { Place } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { PlanQuestions } from "@/components/plan/plan-questions";
import { PlanStrip, showList } from "@/components/plan/plan-strip";
import { usePlaceCounts } from "@/components/plan/use-plan-places";
import { Sheet } from "@/components/ui/sheet";
import { keepQuiet } from "@/components/ui/toast";
import { occasionsIn, termsOf } from "@/lib/course-occasions";
import { countFilters } from "@/lib/course-query";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  findProgrammes,
  type LeftOutProgramme,
  shortenProgramme,
} from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Course, ListedCourse } from "@/types/course";
import { listFilters } from "./active-filters";
import { CourseList, WaitingRows } from "./course-list";
import { CourseSheet } from "./course-sheet";
import { type FilterOptions, Filters } from "./filters";
import { ListHead } from "./list-head";
import { NothingFound } from "./nothing-found";
import {
  LeftOut,
  ProgrammeChoice,
  type ProgrammeOption,
} from "./programme-choice";
import { useCatalogue } from "./use-catalogue";
import "./courses.css";

const ELSEWHERE_FIRST = 5;

export function Catalogue({
  firstCourses,
  leftOut,
  options,
  programmes,
  terms,
  total,
}: {
  /** Real courses for the page before any script has run. */
  firstCourses: ListedCourse[];
  leftOut: LeftOutProgramme[];
  options: FilterOptions;
  programmes: ProgrammeOption[];
  terms: Record<MasterProgramTerm, string>;
  total: number;
}) {
  const planning = usePlan();
  const { coursesFailed, plan, retryCourses } = planning;
  const catalogue = useCatalogue();
  const {
    change,
    choosePlace,
    chooseProgramme,
    countWith,
    elsewhere,
    fits,
    found,
    isDecided,
    query,
    reset,
    setFits,
  } = catalogue;
  const counts = usePlaceCounts();
  const [openCourse, setOpenCourse] = useState<Course | null>(null);
  const [openSheet, setOpenSheet] = useState<"filters" | "programme" | null>(
    null
  );
  const [showsElsewhere, setShowsElsewhere] = useState<ListedCourse[] | null>(
    null
  );

  const programme = programmes.find(({ code }) => code === query.programme);
  const nameTerm = (term: MasterProgramTerm) => termNumber(term, programme?.kind);
  const text = query.text.trim();
  const filters = listFilters(query, programme, nameTerm);
  const filterCount = countFilters(query) + (fits ? 1 : 0);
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
      const inTerms = wanted ? [wanted] : termsOf(course);
      if (inTerms.some((one) => occasionsIn(course, one).length > 1)) {
        // Given twice in a term: the sheet shows both times.
        setOpenCourse(course);
        return;
      }
      keepQuiet();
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

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const isTyping = (event.target as HTMLElement).closest(
        "input, textarea, [contenteditable], [role=dialog]"
      );
      const isCtrlK =
        event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      if (isCtrlK || (event.key === "/" && !isTyping)) {
        event.preventDefault();
        const field = document.querySelector<HTMLInputElement>("#search");
        field?.focus();
        field?.select();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const named = findProgrammes(programmes, text).filter(
    ({ code }) => code !== query.programme
  );
  const missing = findProgrammes(leftOut, text);
  const list = {
    onOpen: setOpenCourse,
    onToggle: toggle,
    programme,
    specialisation: query.specialisation,
    term,
  };

  return (
    <>
      <PlanStrip
        counts={counts}
        kind={programme?.kind}
        onCourse={setOpenCourse}
        onPlace={choosePlace}
        selected={selected}
        terms={terms}
      >
        <label className="search-field">
          <MagnifyingGlassIcon aria-hidden="true" size={20} weight="bold" />
          <input
            aria-label="Search courses"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="search"
            id="search"
            onChange={(event) => change({ text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                // Puts the phone's keyboard away, so that the whole list can be seen.
                event.currentTarget.blur();
              }
            }}
            placeholder="Code, name or subject"
            spellCheck={false}
            type="search"
            value={query.text}
          />
          {query.text ? (
            <button
              aria-label="Clear the search"
              className="icon-button"
              onClick={() => {
                change({ text: "" });
                document.getElementById("search")?.focus();
              }}
              type="button"
            >
              <XIcon size={18} weight="bold" />
            </button>
          ) : null}
        </label>
        <button
          aria-label={
            filterCount > 0 ? `Filters, ${filterCount} in use` : "Filters"
          }
          className="filter-button"
          onClick={() => setOpenSheet("filters")}
          type="button"
        >
          <FadersHorizontalIcon aria-hidden="true" size={20} weight="bold" />
          <span className="filter-word">Filters</span>
          {filterCount > 0 ? <b>{filterCount}</b> : null}
        </button>
      </PlanStrip>

      <div className="wrap browse" id="courses">
        {coursesFailed ? (
          <p className="notice">
            The course list didn’t load. Your plan is safe.{" "}
            <button className="text-link" onClick={retryCourses} type="button">
              Try again
            </button>
          </p>
        ) : null}

        {isDecided ? (
          <section aria-label="Courses">
            <ListHead
              count={found?.length ?? null}
              counts={counts}
              fits={fits}
              nameTerm={nameTerm}
              onChange={change}
              onChangeProgramme={() => setOpenSheet("programme")}
              onFits={setFits}
              onPlace={choosePlace}
              onReset={reset}
              programme={programme}
              query={query}
              selected={selected}
            />
            {named.length > 0 ? (
              <p className="list-programmes">
                {named.length === 1 ? "Programme: " : "Programmes: "}
                {named.map(({ code, count, kind, name }) => (
                  <button
                    className="text-link"
                    key={code}
                    onClick={() => {
                      change({ text: "" });
                      choose(code);
                    }}
                    type="button"
                  >
                    {shortenProgramme(name)}
                    {kind === "master" ? " (master’s)" : ""}, {count} courses
                  </button>
                ))}
              </p>
            ) : null}
            {missing.length > 0 ? (
              <LeftOut
                missing={missing}
                onChoose={(code) => {
                  change({ text: "" });
                  choose(code);
                }}
                programmes={programmes}
              />
            ) : null}
            {found === null && !coursesFailed ? <WaitingRows /> : null}
            {found && found.length > 0 ? (
              <CourseList {...list} courses={found} />
            ) : null}
            {found?.length === 0 && elsewhere.length === 0 ? (
              <NothingFound
                countWith={countWith}
                filters={filters}
                fits={fits}
                isPlace={selected !== null && !text}
                onChange={change}
                onFits={setFits}
                onReset={reset}
                text={text}
              />
            ) : null}
            {elsewhere.length > 0 ? (
              <section className="elsewhere">
                <h3>
                  <b>{elsewhere.length}</b> outside your programme
                </h3>
                <CourseList
                  {...list}
                  courses={
                    showsElsewhere === elsewhere
                      ? elsewhere
                      : elsewhere.slice(0, ELSEWHERE_FIRST)
                  }
                />
                {elsewhere.length > ELSEWHERE_FIRST &&
                showsElsewhere !== elsewhere ? (
                  <button
                    className="text-link"
                    onClick={() => setShowsElsewhere(elsewhere)}
                    type="button"
                  >
                    Show all {elsewhere.length}
                  </button>
                ) : null}
              </section>
            ) : null}
          </section>
        ) : (
          <section aria-labelledby="which" className="undecided">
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
            <section className="elsewhere">
              <h3>Courses that most programmes share</h3>
              <CourseList {...list} courses={firstCourses} />
            </section>
          </section>
        )}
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
        onClose={() => setOpenCourse(null)}
        programmes={programmes}
        terms={terms}
      />
      <PlanQuestions terms={terms} />
    </>
  );
}
