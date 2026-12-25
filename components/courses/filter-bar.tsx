import { useRef } from "react";
import { useArrowKeys } from "@/components/plan/use-arrow-keys";
import { type CourseQuery, countFilters } from "@/lib/course-query";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";

const WRITTEN = "TEN";

interface Option {
  change: Partial<CourseQuery>;
  isOn: boolean;
  label: string;
  /** What a screen reader says when the label alone is too short. */
  name?: string;
}

/** On a computer: what is asked most, one press each, in two rows above the list. */
export function FilterBar({
  countWith,
  fits,
  nameTerm,
  onChange,
  onClear,
  query,
}: {
  countWith: (change: Partial<CourseQuery>) => number | null;
  fits: boolean;
  nameTerm: (term: MasterProgramTerm) => number;
  onChange: (change: Partial<CourseQuery>) => void;
  onClear: () => void;
  query: CourseQuery;
}) {
  /** One value of a field that holds one: a second press takes it away. */
  const one = <Key extends keyof CourseQuery>(
    key: Key,
    value: CourseQuery[Key],
    label: string,
    name?: string
  ): Option => ({
    change: { [key]: query[key] === value ? null : value },
    isOn: query[key] === value,
    label,
    name,
  });
  const written = (list: "examsWith" | "examsWithout"): Option => {
    const other = list === "examsWith" ? "examsWithout" : "examsWith";
    const isOn = query[list].includes(WRITTEN);
    const rest = query[list].filter((exam) => exam !== WRITTEN);
    return {
      change: {
        [list]: isOn ? rest : [...rest, WRITTEN],
        [other]: query[other].filter((exam) => exam !== WRITTEN),
      },
      isOn,
      label: list === "examsWith" ? "Yes" : "No",
      name: list === "examsWith" ? "Yes, written exam" : "No written exam",
    };
  };
  const group = (label: string, options: Option[], isNumber = false) => (
    <Group
      countWith={countWith}
      isNumber={isNumber}
      label={label}
      onChange={onChange}
      options={options}
    />
  );

  return (
    <div className="filter-bar">
      {group(
        "Term",
        MASTER_PROGRAM_TERMS.map((term) =>
          one("term", term, `${nameTerm(term)}`, `Term ${nameTerm(term)}`)
        ),
        true
      )}
      {group(
        "Period",
        STUDY_PERIODS.map((period) =>
          one("period", period, `${period}`, `Period ${period}`)
        ),
        true
      )}
      {group(
        "Block",
        STUDY_BLOCKS.map((block) =>
          one("block", block, `${block}`, `Block ${block}`)
        ),
        true
      )}
      {group("Level", [
        one("level", "avancerad nivå", "avancerad nivå"),
        one("level", "grundnivå", "grundnivå"),
      ])}
      {group("Language", [
        one("language", "English", "English"),
        one("language", "Swedish", "Swedish"),
      ])}
      {group("Campus", [
        one("campus", "Linköping", "Linköping"),
        one("campus", "Norrköping", "Norrköping"),
        one("campus", "Distans", "Distance", "Distance or workplace"),
      ])}
      {group("Written exam", [written("examsWith"), written("examsWithout")])}
      {fits || countFilters(query) > 0 ? (
        <button
          className="text-link filter-clear"
          onClick={onClear}
          type="button"
        >
          Clear filters
        </button>
      ) : null}
    </div>
  );
}

/** One stop for the Tab key; the arrow keys go between its choices. */
function Group({
  countWith,
  isNumber,
  label,
  onChange,
  options,
}: {
  countWith: (change: Partial<CourseQuery>) => number | null;
  isNumber: boolean;
  label: string;
  onChange: (change: Partial<CourseQuery>) => void;
  options: Option[];
}) {
  const group = useRef<HTMLFieldSetElement>(null);
  useArrowKeys(group);
  return (
    <fieldset
      className={isNumber ? "filter-group filter-numbers" : "filter-group"}
      ref={group}
    >
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true">{label}</span>
      <div className="toggles">
        {options.map(({ change, isOn, label: text, name }) => (
          <button
            aria-label={name}
            aria-pressed={isOn}
            className="toggle"
            data-label={text}
            data-none={!isOn && countWith(change) === 0 ? "" : undefined}
            key={text}
            onClick={() => onChange(change)}
            type="button"
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
