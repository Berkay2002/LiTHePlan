import { type ComponentProps, type ReactNode, useMemo, useState } from "react";
import type { Place } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  findProgrammes,
  type LeftOutProgramme,
  shortenProgramme,
} from "@/lib/programme-search";
import type { ListedCourse } from "@/types/course";
import { listFilters } from "./active-filters";
import { CourseList, WaitingRows } from "./course-list";
import { ListHead } from "./list-head";
import { NothingFound } from "./nothing-found";
import { LeftOut, type ProgrammeOption } from "./programme-choice";
import type { useCatalogue } from "./use-catalogue";

type ListProps = Omit<ComponentProps<typeof CourseList>, "courses">;

/** The list with its head, what the words find outside the programme, and the ways on when nothing is found. */
export function Results({
  catalogue: {
    change,
    choosePlace,
    corrected,
    countWith,
    elsewhere,
    fits,
    found,
    isMaybe,
    maybeCount,
    query,
    reset,
    setFits,
    setMaybe,
    setSort,
    sort,
    stillFit,
  },
  choice,
  counts,
  leftOut,
  list,
  nameTerm,
  onChangeProgramme,
  onChoose,
  programmes,
  selected,
  waiting,
}: {
  catalogue: ReturnType<typeof useCatalogue>;
  /**
   * What stands around the first courses until a programme is chosen. The rows between are the same ones before and
   * after, so that a page that opens with "all courses" keeps those the server drew.
   */
  choice: { after: ReactNode; before: ReactNode } | null;
  counts: ReadonlyMap<string, number> | null;
  leftOut: LeftOutProgramme[];
  list: ListProps;
  nameTerm: (term: MasterProgramTerm) => number;
  onChangeProgramme: () => void;
  onChoose: (code: string) => void;
  programmes: ProgrammeOption[];
  selected: Place | null;
  /** The first courses of this very list, when they are known before the rest is here. */
  waiting: ListedCourse[] | null;
}) {
  const { coursesFailed } = usePlan();
  const courses = choice ? waiting : (found ?? waiting);
  const { programme } = list;
  const filters = listFilters(query, programme, nameTerm);
  const text = query.text.trim();
  const startsSo = ({ name }: ProgrammeOption) =>
    shortenProgramme(name).toLowerCase().startsWith(text.toLowerCase());
  const named = findProgrammes(programmes, text)
    .filter(({ code }) => code !== query.programme)
    .sort((a, b) => Number(startsSo(b)) - Number(startsSo(a)));
  const missing = findProgrammes(leftOut, text);
  const hits = named.length + missing.length + elsewhere.length;
  const chooseNamed = (code: string) => {
    change({ text: "" });
    onChoose(code);
  };

  return (
    <section
      aria-label={choice ? undefined : "Courses"}
      aria-labelledby={choice ? "which" : undefined}
      className={choice ? "results undecided" : "results"}
    >
      {choice?.before ?? (
        <>
          <ListHead
            compared={isMaybe && found ? found.map(({ id }) => id) : []}
            corrected={corrected}
            count={found?.length ?? null}
            counts={counts}
            countWith={countWith}
            fits={fits}
            isMaybe={isMaybe}
            maybeCount={maybeCount}
            nameTerm={nameTerm}
            onChange={change}
            onChangeProgramme={onChangeProgramme}
            onFits={setFits}
            onMaybe={setMaybe}
            onPlace={choosePlace}
            onReset={reset}
            onSort={setSort}
            programme={programme}
            query={query}
            selected={selected}
            sort={sort}
            stillFit={stillFit}
          />
          <Named
            key={text}
            missing={missing}
            named={named}
            onChoose={chooseNamed}
            programmes={programmes}
          />
          {courses || coursesFailed ? null : <WaitingRows />}
        </>
      )}
      {courses && courses.length > 0 ? (
        <CourseList {...list} courses={courses} />
      ) : null}
      {choice?.after ?? (
        <>
          {found?.length === 0 && hits === 0 ? (
            <NothingFound
              countWith={countWith}
              filters={filters}
              fits={fits}
              isMaybe={isMaybe}
              // Its term, and its period with its block.
              isPlace={selected !== null && !text && filters.length === 2}
              onChange={change}
              onFits={setFits}
              onMaybe={setMaybe}
              onReset={reset}
              text={corrected ?? text}
            />
          ) : null}
          {elsewhere.length > 0 ? (
            <Elsewhere courses={elsewhere} key={text} list={list} />
          ) : null}
        </>
      )}
    </section>
  );
}

/** Links before the first course: "engineering" is in the name of nearly every programme. */
const MOST_NAMED = 3;

/** The programmes that the words name. */
function Named({
  missing,
  named,
  onChoose,
  programmes,
}: {
  missing: LeftOutProgramme[];
  named: ProgrammeOption[];
  onChoose: (code: string) => void;
  programmes: ProgrammeOption[];
}) {
  const [showsAll, setShowsAll] = useState(false);
  const count = named.length + missing.length;
  const isLong = named.length > 0 && count > MOST_NAMED;
  const shown = isLong && !showsAll ? named.slice(0, MOST_NAMED) : named;
  return (
    <>
      {named.length > 0 ? (
        <p className="list-programmes">
          {count === 1 ? "Programme: " : "Programmes: "}
          {shown.map(({ code, count: courses, kind, name }) => (
            <button
              className="text-link"
              key={code}
              onClick={() => onChoose(code)}
              type="button"
            >
              {shortenProgramme(name)}
              {kind === "master" ? " (master’s)" : ""}, {courses}
              {"\u00a0courses"}
            </button>
          ))}
          {isLong ? (
            <button
              aria-expanded={showsAll}
              className="text-link"
              onClick={() => setShowsAll(!showsAll)}
              type="button"
            >
              {showsAll
                ? "Show fewer programmes"
                : `${count - shown.length} more programme${count - shown.length === 1 ? "" : "s"}`}
            </button>
          ) : null}
        </p>
      ) : null}
      {missing.length > 0 && (showsAll || !isLong) ? (
        <LeftOut
          missing={missing}
          onChoose={onChoose}
          programmes={programmes}
        />
      ) : null}
    </>
  );
}

const FIRST = 5;

function Elsewhere({
  courses,
  list,
}: {
  courses: ListedCourse[];
  list: ListProps;
}) {
  const [showsAll, setShowsAll] = useState(false);
  const first = useMemo(() => courses.slice(0, FIRST), [courses]);
  return (
    <section className="elsewhere">
      <h3>
        <b>{courses.length}</b> outside your programme
      </h3>
      <p>
        To count one in your degree you apply
        {list.programme?.kind === "master"
          ? " for it."
          : " to the programme board after passing it."}
      </p>
      <CourseList {...list} courses={showsAll ? courses : first} />
      {courses.length > FIRST && !showsAll ? (
        <button
          className="text-link"
          onClick={() => setShowsAll(true)}
          type="button"
        >
          Show all {courses.length}
        </button>
      ) : null}
    </section>
  );
}
