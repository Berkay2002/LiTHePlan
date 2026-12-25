import { layoutTerm } from "@/components/plan/places";
import { usePlan } from "@/components/plan/plan-provider";
import { FigureClash } from "@/components/ui/figure";
import type { PlacedCourse } from "@/lib/account-sync";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { kindOf, termNumber } from "@/lib/term-names";

const WIDTH = 24;
const HEIGHT = 8;
const GAP = 2;
const LINE = 1.5;

const coursesIn = (courses: PlacedCourse[], term: MasterProgramTerm) =>
  courses.filter((one) => one.term === term).map(({ course }) => course);

/** Three terms as the plan page draws them small, except that what both plans have is grey. */
export function PlanFigure({
  only,
  shared = [],
}: {
  only: PlacedCourse[];
  shared?: PlacedCourse[];
}) {
  const kind = kindOf(usePlan().programme);
  return (
    <div aria-hidden="true" className="plan-figure">
      {MASTER_PROGRAM_TERMS.map((term) => {
        const both = coursesIn(shared, term);
        const { clashes, gaps, pieces } = layoutTerm(
          [...both, ...coursesIn(only, term)],
          term
        );
        const cells = [
          ...gaps.map((gap) => ({ ...gap, look: "gap", span: 1 })),
          ...pieces.map(({ block, course, span, startsIn }) => {
            const own = course.level === "grundnivå" ? "open" : "solid";
            const look = both.includes(course) ? "taken" : own;
            return { block, look, period: startsIn, span };
          }),
          ...clashes.map(({ block, period, together }) => ({
            block,
            look: together ? "solid" : "clash",
            period,
            span: 1,
          })),
        ];
        return (
          <div key={term}>
            <span>Term </span>
            {termNumber(term, kind)}
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${WIDTH * 2 + GAP} ${HEIGHT * 4 + GAP * 3}`}
            >
              {cells.map(({ block, look, period, span }) => {
                const x = (period - 1) * (WIDTH + GAP);
                const y = (block - 1) * (HEIGHT + GAP);
                const key = `${period}-${block}`;
                if (look === "clash") {
                  return <FigureClash key={key} top={y} x={x} />;
                }
                // An outline is drawn half outside its shape, so the shape is that much smaller
                const line = look === "open" ? LINE : 0;
                return (
                  <rect
                    className={`figure-${look}`}
                    height={HEIGHT - line}
                    key={key}
                    rx={1}
                    strokeWidth={line}
                    width={WIDTH * span + GAP * (span - 1) - line}
                    x={x + line / 2}
                    y={y + line / 2}
                  />
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
