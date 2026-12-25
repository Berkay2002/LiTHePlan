import type { CSSProperties } from "react";
import { cutSlabs } from "@/lib/course-page";
import {
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
} from "@/lib/term-plan-schedule";
import type { Offering } from "@/types/course";

/** Somebody else in a place: one of the visitor's own courses. */
export interface Rival {
  block: StudyBlock;
  code: string;
  /** False for two courses the university lets you read together in one block. */
  isClash: boolean;
  period: 1 | 2;
}

/** How far down the bracket starts, and how many rows it runs. */
const reach = (from: number, to: number) =>
  ({
    "--rows": Math.abs(from - to),
    "--start": Math.min(from, to) - 1,
  }) as CSSProperties;

const placeOf = ({ block, period }: Rival) => `${period}-${block}`;

const middle = ({ from, to }: { from: number; to: number }) => (from + to) / 2;

/** A term with one course in it, drawn as the time it takes. Decoration for a screen reader: the words stand beside it. */
export function TimeBoard({
  code,
  credits,
  isAdvanced,
  isPressed,
  offering,
  rivals = [],
}: {
  code: string;
  credits: number;
  isAdvanced: boolean;
  /** Just put in the plan by a press: the piece goes down into its place. */
  isPressed?: boolean;
  offering: Offering;
  rivals?: Rival[];
}) {
  const { periods } = offering;
  const slabs = cutSlabs(periods, credits);
  const inBoth = periods[1] !== undefined && periods[2] !== undefined;
  const ends = STUDY_PERIODS.map((period) =>
    slabs.filter((slab) => slab.period === period && slab.span === 1)
  );
  const isStep = ends[0].length > 0 && ends[1].length > 0;
  const kind = isAdvanced ? "solid" : "open";
  const isTaken = (rival: Rival) =>
    periods[rival.period]?.includes(rival.block) ?? false;

  return (
    <div
      aria-hidden="true"
      className="time-board"
      data-pressed={isPressed ? "" : undefined}
    >
      {STUDY_PERIODS.map((period) => (
        <span
          className="time-period"
          key={period}
          style={{ gridColumn: period + 1 }}
        >
          Period {period}
        </span>
      ))}
      <span className="time-block time-corner">Block</span>
      {STUDY_BLOCKS.map((block) => (
        <span className="time-block" key={block} style={{ gridRow: block + 1 }}>
          <span>Block </span>
          {block}
        </span>
      ))}
      {STUDY_PERIODS.flatMap((period) =>
        STUDY_BLOCKS.map((block) => (
          <span
            className="time-gap"
            key={`${period}-${block}`}
            style={{ gridColumn: period + 1, gridRow: block + 1 }}
          />
        ))
      )}
      {[...new Set(rivals.map(placeOf))].map((place) => {
        const there = rivals.filter((rival) => placeOf(rival) === place);
        const [first] = there;
        return (
          <span
            className="time-rival"
            data-clash={
              isTaken(first) && there.some(({ isClash }) => isClash)
                ? ""
                : undefined
            }
            data-half={isTaken(first) ? "" : undefined}
            key={place}
            style={{ gridColumn: first.period + 1, gridRow: first.block + 1 }}
          >
            {there.map(({ code: other }) => (
              <span key={other}>{other}</span>
            ))}
          </span>
        );
      })}
      {slabs.map((slab) => {
        const inThere = rivals.filter(
          (rival) =>
            isTaken(rival) &&
            (slab.span === 2 || rival.period === slab.period) &&
            rival.block >= slab.from &&
            rival.block <= slab.to
        );
        return (
          <span
            className={`time-slab time-slab-${kind}`}
            data-clash={inThere.some(({ isClash }) => isClash) ? "" : undefined}
            data-half={inThere.length > 0 ? "" : undefined}
            key={`${slab.period}-${slab.from}`}
            style={{
              gridColumn: `${slab.period + 1} / span ${slab.span}`,
              gridRow: `${slab.from + 1} / ${slab.to + 2}`,
            }}
          >
            <b>{code}</b>
            {slab.credits ? <span>{slab.credits} hp</span> : null}
          </span>
        );
      })}
      {isStep ? (
        <span className="time-step">
          {ends[1].map((end) => (
            <i
              data-down={middle(ends[0][0]) < middle(end) ? "" : undefined}
              key={end.from}
              style={reach(middle(ends[0][0]), middle(end))}
            />
          ))}
        </span>
      ) : null}
      {slabs.length === 0 ? (
        <span
          className={`time-slab time-slab-${kind} time-loose`}
          style={{
            gridColumn: inBoth ? "2 / span 2" : `${periods[1] ? 2 : 3}`,
          }}
        >
          <b>{code}</b>
          <span>{credits} hp, no set block</span>
        </span>
      ) : null}
    </div>
  );
}
