"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useId } from "react";
import type { NamedSpecialisation } from "@/lib/course-page";
import {
  type LeftOutProgramme,
  shortenProgramme,
} from "@/lib/programme-search";
import type { Programme } from "@/types/course";

export interface ProgrammeOption
  extends Pick<Programme, "code" | "kind" | "name" | "nameSv"> {
  /** How many courses its plan holds. */
  count: number;
  specialisations: NamedSpecialisation[];
}

const GROUPS = [
  { kind: "civilingenjör", name: "Civilingenjör", terms: "Terms 7, 8 and 9" },
  { kind: "master", name: "Master’s programme", terms: "Terms 1, 2 and 3" },
] as const;

const isMaster = (code: string) => code.startsWith("6M");

/**
 * Every programme by name, in two groups: side by side where there is room, one at a time where there isn't.
 * Works before any script has run: the groups are radio buttons and the names are links.
 */
export function ProgrammeChoice({
  chosen,
  leftOut,
  onChoose,
  onHover,
  programmes,
}: {
  chosen: string | null;
  leftOut: LeftOutProgramme[];
  onChoose: (code: string) => void;
  /** The programme under the pointer, or null again. */
  onHover?: (code: string | null) => void;
  programmes: ProgrammeOption[];
}) {
  const id = useId();
  const startsWith = chosen && isMaster(chosen) ? "master" : "civilingenjör";
  return (
    <div className="programmes">
      <div className="programme-groups">
        {GROUPS.map(({ kind, name }) => (
          <label className="programme-tab" key={kind}>
            <input
              className="sr-only"
              data-kind={kind}
              defaultChecked={kind === startsWith}
              name={`${id}-kind`}
              type="radio"
            />
            {name}
          </label>
        ))}
      </div>
      <div className="programme-columns">
        {GROUPS.map(({ kind, name, terms }) => {
          const inGroup = programmes.filter(
            (programme) => (programme.kind ?? "civilingenjör") === kind
          );
          const missing = leftOut.filter(
            ({ code }) => isMaster(code) === (kind === "master")
          );
          return (
            <section className="programme-group" data-kind={kind} key={kind}>
              <h3>
                <span className="programme-kind">{name}</span>{" "}
                <span>{terms}</span>
                <span className="programme-unit">Courses</span>
              </h3>
              <ul>
                {inGroup.map((programme, index) => {
                  const short = shortenProgramme(programme.name);
                  const before =
                    index > 0 && shortenProgramme(inGroup[index - 1].name);
                  return (
                    <li key={programme.code}>
                      <span aria-hidden="true" className="programme-letter">
                        {before && before[0] === short[0] ? "" : short[0]}
                      </span>
                      <a
                        aria-current={
                          programme.code === chosen ? "true" : undefined
                        }
                        className="programme"
                        href={`/programme/${programme.code}`}
                        onBlur={() => onHover?.(null)}
                        onClick={(event) => {
                          if (
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey
                          ) {
                            return;
                          }
                          event.preventDefault();
                          onChoose(programme.code);
                        }}
                        onFocus={() => onHover?.(programme.code)}
                        onMouseEnter={() => onHover?.(programme.code)}
                        onMouseLeave={() => onHover?.(null)}
                      >
                        <span className="programme-name">{short}</span>
                        {programme.code === chosen ? (
                          <CheckIcon
                            aria-hidden="true"
                            size={18}
                            weight="bold"
                          />
                        ) : null}
                        <span className="programme-count">
                          {programme.count}
                          <span className="sr-only"> courses</span>
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
              <details className="left-out">
                <summary>Not here: {missing.length} programmes</summary>
                <LeftOut
                  missing={missing}
                  onChoose={onChoose}
                  programmes={programmes}
                />
              </details>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Programmes a student looks for in vain: why, and the one with nearly the same plan. */
export function LeftOut({
  missing,
  onChoose,
  programmes,
}: {
  missing: LeftOutProgramme[];
  onChoose: (code: string) => void;
  programmes: ProgrammeOption[];
}) {
  return (
    <ul className="left-out-list">
      {missing.map(({ code, insteadOf, name, reason }) => {
        const nearest = programmes.find(
          (programme) => programme.code === insteadOf
        );
        return (
          <li key={code}>
            <b>{shortenProgramme(name)}</b>
            <span>{reason}</span>
            {nearest ? (
              <button
                className="text-link"
                onClick={() => onChoose(nearest.code)}
                type="button"
              >
                Use {shortenProgramme(nearest.name)}, which is nearly the same
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
