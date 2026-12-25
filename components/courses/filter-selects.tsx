import { useMemo } from "react";
import { Select } from "@/components/ui/select";
import type { CourseQuery, CourseSort } from "@/lib/course-query";
import { EXAMS, KIND_NAMES } from "@/lib/course-words";
import type { FilterOptions } from "./filters";
import type { ProgrammeOption } from "./programme-choice";

const WRITTEN = "TEN";
const isOther = (exam: string) => exam !== WRITTEN;

/** On a computer: the three long lists, beside the search field, so that they stay while the page scrolls. */
export function FilterSelects({
  countWith,
  onChange,
  options: { areas, exams },
  programme,
  query,
}: {
  countWith: (change: Partial<CourseQuery>) => number | null;
  onChange: (change: Partial<CourseQuery>) => void;
  options: FilterOptions;
  programme: ProgrammeOption | undefined;
  query: CourseQuery;
}) {
  const specialisations = programme?.specialisations ?? [];
  const { examsWith, huvudomrade: area } = query;
  // Only what gives a course, with the other filters as they are.
  const [someAreas, someExams] = useMemo(
    () => [
      areas.filter((one) => one === area || countWith({ huvudomrade: one })),
      exams.filter(
        (one) =>
          isOther(one) &&
          (examsWith.includes(one) ||
            countWith({
              examsWith: [...examsWith.filter((exam) => !isOther(exam)), one],
            }))
      ),
    ],
    [area, areas, countWith, exams, examsWith]
  );
  return (
    <>
      {specialisations.length > 0 ? (
        <Select
          any="All specialisations"
          className={query.specialisation ? "is-chosen" : ""}
          label="Specialisation"
          onChange={(specialisation) => onChange({ specialisation })}
          options={specialisations.map(({ code, kind, name }) => ({
            group: kind ? KIND_NAMES[kind] : undefined,
            label: name,
            value: code,
          }))}
          placeholder="Specialisation"
          value={query.specialisation}
        />
      ) : null}
      <Select
        any="All huvudområden"
        className={query.huvudomrade ? "is-chosen" : ""}
        label="Huvudområde"
        onChange={(huvudomrade) => onChange({ huvudomrade })}
        options={someAreas.map((one) => ({ label: one, value: one }))}
        placeholder="Huvudområde"
        value={query.huvudomrade}
      />
      <Select
        any="Any examination"
        className={query.examsWith.some(isOther) ? "is-chosen" : ""}
        label="Examination"
        onChange={(exam) =>
          onChange({
            examsWith: [
              ...query.examsWith.filter((one) => !isOther(one)),
              ...(exam ? [exam] : []),
            ],
          })
        }
        options={someExams.map((exam) => ({
          label: EXAMS[exam] ?? exam,
          value: exam,
        }))}
        placeholder="Examination"
        value={query.examsWith.find(isOther) ?? null}
      />
    </>
  );
}

export function SortSelect({
  hasProgramme,
  onChange,
  sort,
}: {
  hasProgramme: boolean;
  onChange: (sort: CourseSort | null) => void;
  sort: CourseSort | null;
}) {
  return (
    <Select<CourseSort>
      any={hasProgramme ? "Compulsory first" : "Most shared first"}
      className="sort"
      label="Sort"
      onChange={onChange}
      options={[
        { label: "By name", value: "name" },
        { label: "By code", value: "code" },
        { label: "By time", value: "time" },
        { label: "Fewest scheduled hours", value: "hours" },
      ]}
      value={sort}
    />
  );
}
