import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { layoutTerm } from "./places";

const WIDTH = 24;
const HEIGHT = 8;
const GAP = 2;
const TERM = WIDTH * 2 + GAP;
const BETWEEN = 10;
const LINE = 1.5;

/** The whole plan as a picture: three terms of 2 periods x 4 blocks. Its height is set in CSS. */
export function PlanFigure({
  terms,
}: {
  terms: Record<MasterProgramTerm, Course[]>;
}) {
  return (
    <svg
      aria-hidden="true"
      className="figure plan-figure"
      viewBox={`0 0 ${TERM * 3 + BETWEEN * 2} ${HEIGHT * 4 + GAP * 3}`}
    >
      {MASTER_PROGRAM_TERMS.map((term, index) => {
        const { clashes, gaps, pieces } = layoutTerm(terms[term], term);
        const left = index * (TERM + BETWEEN);
        const x = (period: number) => left + (period - 1) * (WIDTH + GAP);
        const y = (block: number) => (block - 1) * (HEIGHT + GAP);
        return (
          <g key={term}>
            {gaps.map(({ block, period }) => (
              <rect
                className="figure-gap"
                height={HEIGHT}
                key={`${period}-${block}`}
                rx={1}
                width={WIDTH}
                x={x(period)}
                y={y(block)}
              />
            ))}
            {pieces.map(({ block, course, span, startsIn }) => {
              const line = course.level === "grundnivå" ? LINE : 0;
              return (
                <rect
                  className={line ? "figure-open" : "figure-solid"}
                  height={HEIGHT - line}
                  key={`${startsIn}-${block}`}
                  rx={1}
                  strokeWidth={line || 1}
                  width={(span === 2 ? TERM : WIDTH) - line}
                  x={x(startsIn) + line / 2}
                  y={y(block) + line / 2}
                />
              );
            })}
            {clashes.map(({ block, period }) => (
              <g className="figure-clash" key={`${period}-${block}`}>
                <rect
                  height={HEIGHT / 2 - 0.5}
                  width={WIDTH * 0.75}
                  x={x(period)}
                  y={y(block)}
                />
                <rect
                  height={HEIGHT / 2 - 0.5}
                  width={WIDTH * 0.75}
                  x={x(period) + WIDTH * 0.25}
                  y={y(block) + HEIGHT / 2 + 0.5}
                />
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
