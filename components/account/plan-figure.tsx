import { usePlan } from "@/components/plan/plan-provider";
import type { PlacedCourse } from "@/lib/account-sync";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { kindOf, termNumber } from "@/lib/term-names";
import {
  getCourseBlocksForPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
} from "@/lib/term-plan-schedule";

const WIDTH = 24;
const HEIGHT = 8;
const GAP = 2;
const BETWEEN = 12;
const LABEL = 14;
const TERM_WIDTH = WIDTH * 2 + GAP;

const placesOf = (courses: PlacedCourse[], term: MasterProgramTerm) =>
  new Set(
    courses
      .filter((one) => one.term === term)
      .flatMap(({ course }) =>
        STUDY_PERIODS.flatMap((period) =>
          getCourseBlocksForPeriod(course, period, term).map(
            (block) => `${period}-${block}`
          )
        )
      )
  );

/** Three terms in the site's figure: grey is what both plans have, filled is what only this one has. */
export function PlanFigure({
  only,
  shared = [],
}: {
  only: PlacedCourse[];
  shared?: PlacedCourse[];
}) {
  const kind = kindOf(usePlan().programme);
  return (
    <svg
      aria-hidden="true"
      className="plan-figure"
      viewBox={`0 0 ${TERM_WIDTH * 3 + BETWEEN * 2} ${LABEL + HEIGHT * 4 + GAP * 3}`}
    >
      {MASTER_PROGRAM_TERMS.map((term, index) => {
        const mine = placesOf(only, term);
        const both = placesOf(shared, term);
        const left = index * (TERM_WIDTH + BETWEEN);
        const places = STUDY_PERIODS.map((period) =>
          STUDY_BLOCKS.map((block) => {
            const place = `${period}-${block}`;
            const rest = both.has(place) ? "taken" : "gap";
            return (
              <rect
                className={`figure-${mine.has(place) ? "solid" : rest}`}
                height={HEIGHT}
                key={`${term}-${place}`}
                rx={1}
                width={WIDTH}
                x={left + (period - 1) * (WIDTH + GAP)}
                y={LABEL + (block - 1) * (HEIGHT + GAP)}
              />
            );
          })
        );
        return (
          <g key={term}>
            <text x={left} y={9}>
              Term {termNumber(term, kind)}
            </text>
            {places}
          </g>
        );
      })}
    </svg>
  );
}
