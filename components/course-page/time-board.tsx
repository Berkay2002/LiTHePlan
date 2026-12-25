import type { CSSProperties } from "react";
import { FlyingPiece } from "@/components/ui/flying-piece";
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
  /** It wants the place at the same time as this course, or as another one in the plan. False for two that can be read together. */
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
  isFlying,
  isPressed,
  offering,
  rivals = [],
}: {
  code: string;
  credits: number;
  isAdvanced: boolean;
  /** Its first piece comes from the page before, or goes on to the next. */
  isFlying?: boolean;
  /** Just put in the plan by a press: the piece goes down into its place. */
  isPressed?: boolean;
  offering: Offering;
  rivals?: Rival[];
}) {
  const { periods } = offering;
  const slabs = cutSlabs(periods, credits);
  const inBoth = periods[1] !== undefined && periods[2] !== undefined;
  const loose = STUDY_PERIODS.filter((period) => periods[period]?.length === 0);
  // The university states credits for the whole course only, never for one of its periods
  const inAll = `${credits} hp${inBoth && slabs[0]?.span === 1 ? " in all" : ""}`;
  const ends = STUDY_PERIODS.map((period) =>
    slabs.filter((slab) => slab.period === period && slab.span === 1)
  );
  const isStep = ends[0].length > 0 && ends[1].length > 0;
  const kind = isAdvanced ? "solid" : "open";
  const isTaken = (rival: Rival) =>
    periods[rival.period]?.includes(rival.block) ?? false;
  /** Where it has the place to itself. A shared place is drawn on its own, with everybody in it. */
  const alone = Object.fromEntries(
    Object.entries(periods).map(([period, blocks]) => [
      period,
      blocks.filter(
        (block) =>
          !rivals.some(
            (rival) => rival.period === Number(period) && rival.block === block
          )
      ),
    ])
  ) as Offering["periods"];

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
        STUDY_BLOCKS.filter(
          (block) =>
            !rivals.some(
              (rival) => rival.period === period && rival.block === block
            )
        ).map((block) => (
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
        const isShared = isTaken(first);
        const others = there.map(({ code: other }) => (
          <span className="time-rival" key={other}>
            {other}
          </span>
        ));
        return (
          <span
            className={isShared ? "time-shared" : "time-others"}
            data-clash={there.some(({ isClash }) => isClash) ? "" : undefined}
            data-step={isStep && first.period === 1 ? "" : undefined}
            key={place}
            style={{ gridColumn: first.period + 1, gridRow: first.block + 1 }}
          >
            {isShared ? (
              <b className={`time-own time-slab-${kind}`}>{code}</b>
            ) : null}
            {others}
          </span>
        );
      })}
      {cutSlabs(alone, credits).map((slab, index) => {
        const piece = (
          <span
            className={`time-slab time-slab-${kind}`}
            key={`${slab.period}-${slab.from}`}
            style={{
              gridColumn: `${slab.period + 1} / span ${slab.span}`,
              gridRow: `${slab.from + 1} / ${slab.to + 2}`,
            }}
          >
            <b>{code}</b>
            {slab.credits ? <span>{inAll}</span> : null}
          </span>
        );
        return isFlying && index === 0 ? (
          <FlyingPiece key="flying">{piece}</FlyingPiece>
        ) : (
          piece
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
      {loose.length > 0 ? (
        <span
          className={`time-slab time-slab-${kind} time-loose`}
          style={{
            gridColumn: `${loose[0] + 1} / span ${loose.length}`,
          }}
        >
          <b>{code}</b>
          <span>
            {slabs.length > 0 ? "No set block" : `${credits} hp, no set block`}
          </span>
        </span>
      ) : null}
    </div>
  );
}
