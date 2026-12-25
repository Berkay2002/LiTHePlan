"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import type { CourseQuery } from "@/lib/course-query";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
  type StudyPeriod,
} from "@/lib/term-plan-schedule";
import type { Programme } from "@/types/course";

export interface FilterOptions {
  areas: string[];
  campuses: string[];
  exams: string[];
  programmes: Programme[];
}

const EXAMS: Record<string, string> = {
  LAB: "Laboratory work",
  PROJ: "Project",
  SEM: "Seminars",
  TEN: "Written exam",
  UPG: "Assignments",
};

function Choice<Value extends number | string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: Value | null) => void;
  options: readonly { label: string; value: Value }[];
  value: Value | null;
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="choices">
        {options.map((option) => (
          <button
            aria-pressed={value === option.value}
            className="choice"
            key={option.value}
            onClick={() =>
              onChange(value === option.value ? null : option.value)
            }
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Select({
  children,
  className = "",
  label,
  onChange,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  label: string;
  onChange: (value: string | null) => void;
  value: string | null;
}) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      <span className="select">
        <select
          onChange={(event) => onChange(event.target.value || null)}
          value={value ?? ""}
        >
          {children}
        </select>
        <CaretDownIcon aria-hidden="true" size={18} weight="bold" />
      </span>
    </label>
  );
}

const TERM_OPTIONS = MASTER_PROGRAM_TERMS.map((value) => ({
  label: `Term ${value}`,
  value,
}));
const LEVEL_OPTIONS = [
  { label: "Avancerad nivå", value: "avancerad nivå" },
  { label: "Grundnivå", value: "grundnivå" },
] as const;

export function Filters({
  countAt,
  fits,
  onChange,
  onFits,
  options,
  query,
}: {
  /** How many courses of the current list are given in a place, whatever place is chosen. */
  countAt: (period: StudyPeriod, block: StudyBlock) => number | null;
  fits: boolean;
  onChange: (change: Partial<CourseQuery>) => void;
  onFits: (fits: boolean) => void;
  options: FilterOptions;
  query: CourseQuery;
}) {
  const specialisations =
    options.programmes.find(({ code }) => code === query.programme)
      ?.specialisations ?? [];

  return (
    <div className="filters">
      <Choice
        label="Term"
        onChange={(term) => onChange({ term })}
        options={TERM_OPTIONS}
        value={query.term}
      />
      <fieldset className="field">
        <legend>Place in the term</legend>
        <div className="time-picker">
          {STUDY_PERIODS.map((period) => (
            <button
              aria-pressed={query.period === period && !query.block}
              className="time-head"
              key={period}
              onClick={() =>
                onChange(
                  query.period === period && !query.block
                    ? { block: null, period: null }
                    : { block: null, period }
                )
              }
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
              onClick={() =>
                onChange(
                  query.block === block && !query.period
                    ? { block: null, period: null }
                    : { block, period: null }
                )
              }
              style={{ gridColumn: 1, gridRow: block + 1 }}
              type="button"
            >
              Block {block}
            </button>
          ))}
          {STUDY_PERIODS.flatMap((period) =>
            STUDY_BLOCKS.map((block) => {
              const isChosen =
                (query.block !== null || query.period !== null) &&
                (query.block ?? block) === block &&
                (query.period ?? period) === period;
              return (
                <button
                  aria-label={`Period ${period}, block ${block}: ${countAt(period, block) ?? "some"} courses`}
                  aria-pressed={isChosen}
                  className="time-place"
                  key={`${period}-${block}`}
                  onClick={() =>
                    onChange(
                      query.block === block && query.period === period
                        ? { block: null, period: null }
                        : { block, period }
                    )
                  }
                  style={{ gridColumn: period + 1, gridRow: block + 1 }}
                  type="button"
                >
                  {countAt(period, block)}
                </button>
              );
            })
          )}
        </div>
        <p className="field-help">
          The week’s hours are divided into four timetable blocks. Two courses
          in the same block and period clash.
        </p>
      </fieldset>
      <label className="switch">
        <input
          checked={fits}
          onChange={(event) => onFits(event.target.checked)}
          type="checkbox"
        />
        <span>Only courses that fit my plan</span>
      </label>
      <Choice
        label="Level"
        onChange={(level) => onChange({ level })}
        options={LEVEL_OPTIONS}
        value={query.level}
      />
      {specialisations.length > 0 ? (
        <Select
          label="Specialisation"
          onChange={(specialisation) => onChange({ specialisation })}
          value={query.specialisation}
        >
          <option value="">All</option>
          {specialisations.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </Select>
      ) : null}
      {options.areas.length > 0 ? (
        <Select
          label="Huvudområde"
          onChange={(huvudomrade) => onChange({ huvudomrade })}
          value={query.huvudomrade}
        >
          <option value="">All</option>
          {options.areas.map((area) => (
            <option key={area}>{area}</option>
          ))}
        </Select>
      ) : null}
      <Choice
        label="Campus"
        onChange={(campus) => onChange({ campus })}
        options={options.campuses.map((value) => ({ label: value, value }))}
        value={query.campus}
      />
      {options.exams.length > 0 ? (
        <fieldset className="field">
          <legend>Examination</legend>
          <div className="choices">
            {options.exams.map((exam) => {
              const isOn = query.examsWith.includes(exam);
              return (
                <button
                  aria-pressed={isOn}
                  className="choice"
                  key={exam}
                  onClick={() =>
                    onChange({
                      examsWith: isOn
                        ? query.examsWith.filter((value) => value !== exam)
                        : [...query.examsWith, exam],
                    })
                  }
                  type="button"
                >
                  {EXAMS[exam] ?? exam}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
