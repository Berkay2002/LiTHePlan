"use client";

import type { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import type { CourseQuery } from "@/lib/course-query";
import { EXAMS, KIND_NAMES } from "@/lib/course-words";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { ProgrammeOption } from "./programme-choice";

export interface FilterOptions {
  areas: string[];
  campuses: string[];
  exams: string[];
}

interface Option {
  change: Partial<CourseQuery>;
  isOn: boolean;
  label: ReactNode;
}

const only = <Value,>(isOn: boolean, value: Value) => (isOn ? null : value);

/** What can narrow the list, each choice with the number of courses it leaves. */
export function Filters({
  countWith,
  fits,
  nameTerm,
  onChange,
  onFits,
  options,
  programme,
  query,
}: {
  /** How many courses the list has with this change made to it. */
  countWith: (change: Partial<CourseQuery>) => number | null;
  /** Null while the plan is empty: then everything fits. */
  fits: boolean | null;
  nameTerm: (term: MasterProgramTerm) => number;
  onChange: (change: Partial<CourseQuery>) => void;
  onFits: (fits: boolean) => void;
  options: FilterOptions;
  programme: ProgrammeOption | undefined;
  query: CourseQuery;
}) {
  const toggleExam = (list: "examsWith" | "examsWithout", exam: string) => {
    const other = list === "examsWith" ? "examsWithout" : "examsWith";
    const isOn = query[list].includes(exam);
    return {
      [list]: isOn
        ? query[list].filter((value) => value !== exam)
        : [...query[list], exam],
      [other]: query[other].filter((value) => value !== exam),
    };
  };
  const place = (period: 1 | 2 | null, block: number | null) =>
    query.period === period && query.block === block
      ? { block: null, period: null }
      : { block, period };

  return (
    <div className="filters">
      <OptionList
        className="options-across"
        countWith={countWith}
        legend="Term"
        onChange={onChange}
        options={MASTER_PROGRAM_TERMS.map((term) => ({
          change: { term: only(query.term === term, term) },
          isOn: query.term === term,
          label: `Term ${nameTerm(term)}`,
        }))}
      />
      <fieldset className="field">
        <legend>Place in the term</legend>
        <div className="time-picker">
          {STUDY_PERIODS.map((period) => (
            <button
              aria-pressed={query.period === period && !query.block}
              className="time-head"
              key={period}
              onClick={() => onChange(place(period, null))}
              style={{ gridColumn: period + 1, gridRow: 1 }}
              type="button"
            >
              Period {period}
            </button>
          ))}
          {STUDY_BLOCKS.map((block) => (
            <button
              aria-pressed={query.block === block && !query.period}
              className="time-side"
              key={block}
              onClick={() => onChange(place(null, block))}
              style={{ gridColumn: 1, gridRow: block + 1 }}
              type="button"
            >
              Block {block}
            </button>
          ))}
          {STUDY_PERIODS.flatMap((period) =>
            STUDY_BLOCKS.map((block) => {
              const count = countWith({ block, period });
              const isChosen =
                (query.block !== null || query.period !== null) &&
                (query.block ?? block) === block &&
                (query.period ?? period) === period;
              return (
                <button
                  aria-label={`Period ${period}, block ${block}: ${count ?? "some"} courses`}
                  aria-pressed={isChosen}
                  className="time-place"
                  key={`${period}-${block}`}
                  onClick={() => onChange(place(period, block))}
                  style={{ gridColumn: period + 1, gridRow: block + 1 }}
                  type="button"
                >
                  {count}
                </button>
              );
            })
          )}
        </div>
        <p className="field-help">
          A week’s hours are divided into four timetable blocks. Two courses in
          the same block and period usually clash.
        </p>
      </fieldset>
      {fits === null ? null : (
        <Checkbox checked={fits} onChange={onFits}>
          Only courses that fit my plan
        </Checkbox>
      )}
      <OptionList
        countWith={countWith}
        legend="Level"
        onChange={onChange}
        options={(["avancerad nivå", "grundnivå"] as const).map((level) => ({
          change: { level: only(query.level === level, level) },
          isOn: query.level === level,
          label: level[0].toUpperCase() + level.slice(1),
        }))}
      />
      <OptionList
        countWith={countWith}
        legend="Examination"
        onChange={onChange}
        options={options.exams.flatMap((exam) => {
          const label = EXAMS[exam] ?? exam;
          const withIt = {
            change: toggleExam("examsWith", exam),
            isOn: query.examsWith.includes(exam),
            label,
          };
          return exam === "TEN"
            ? [
                withIt,
                {
                  change: toggleExam("examsWithout", exam),
                  isOn: query.examsWithout.includes(exam),
                  label: `No ${label.toLowerCase()}`,
                },
              ]
            : [withIt];
        })}
      />
      <OptionList
        countWith={countWith}
        help="Many courses are in Swedish, or in English when someone in the group doesn’t know Swedish. Those are under both."
        legend="Language"
        onChange={onChange}
        options={(["English", "Swedish"] as const).map((language) => ({
          change: { language: only(query.language === language, language) },
          isOn: query.language === language,
          label: language,
        }))}
      />
      <OptionList
        countWith={countWith}
        legend="Campus"
        onChange={onChange}
        options={options.campuses.map((campus) => ({
          change: { campus: only(query.campus === campus, campus) },
          isOn: query.campus === campus,
          label: campus === "Distans" ? "Distance or workplace" : campus,
        }))}
      />
      {[
        ...Map.groupBy(programme?.specialisations ?? [], ({ kind }) => kind),
      ].map(([kind, specialisations]) => (
        <OptionList
          countWith={countWith}
          isLong
          key={kind}
          legend={kind ? KIND_NAMES[kind] : "Specialisation"}
          onChange={onChange}
          options={specialisations.map(({ code, name }) => ({
            change: {
              specialisation: only(query.specialisation === code, code),
            },
            isOn: query.specialisation === code,
            label: name,
          }))}
        />
      ))}
      <OptionList
        countWith={countWith}
        isLong
        legend="Huvudområde"
        onChange={onChange}
        options={options.areas.map((area) => ({
          change: { huvudomrade: only(query.huvudomrade === area, area) },
          isOn: query.huvudomrade === area,
          label: <span lang="sv">{area}</span>,
        }))}
      />
    </div>
  );
}

const LONG = 6;

function OptionList({
  className = "",
  countWith,
  help,
  isLong,
  legend,
  onChange,
  options,
}: {
  className?: string;
  countWith: (change: Partial<CourseQuery>) => number | null;
  help?: string;
  /** Leaves out what gives nothing, and folds what is more than a few. */
  isLong?: boolean;
  legend: string;
  onChange: (change: Partial<CourseQuery>) => void;
  options: Option[];
}) {
  const counted = options
    .map((option) => ({
      ...option,
      count: option.isOn ? null : countWith(option.change),
    }))
    .filter(({ count, isOn }) => !isLong || isOn || count !== 0);
  if (isLong) {
    counted.sort(
      (a, b) =>
        (b.count ?? Number.POSITIVE_INFINITY) -
        (a.count ?? Number.POSITIVE_INFINITY)
    );
  }
  if (counted.length === 0) {
    return null;
  }
  const show = (some: typeof counted) => (
    <ul className={`options ${className}`}>
      {some.map(({ change, count, isOn, label }, index) => (
        <li key={typeof label === "string" ? label : index}>
          <button
            aria-pressed={isOn}
            className="option"
            disabled={count === 0}
            onClick={() => onChange(change)}
            type="button"
          >
            <span>{label}</span>
            <span className="option-count">{count}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  const rest = counted.slice(LONG);
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      {show(isLong ? counted.slice(0, LONG) : counted)}
      {isLong && rest.length > 0 ? (
        <details className="more">
          <summary>{rest.length} more</summary>
          {show(rest)}
        </details>
      ) : null}
      {help ? <p className="field-help">{help}</p> : null}
    </fieldset>
  );
}
