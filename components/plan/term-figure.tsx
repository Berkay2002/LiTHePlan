import { FigureClash } from "@/components/ui/figure";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course } from "@/types/course";
import { layoutTerm } from "./places";

const WIDTH = 24;
const HEIGHT = 8;
const GAP = 2;
const LINE = 1.5;

/** A whole term as small as an icon: what is taken, what clashes, what is open. The numbers beside it say the rest. */
export function TermFigure({
  courses,
  term,
}: {
  courses: Course[];
  term: MasterProgramTerm;
}) {
  const { clashes, gaps, pieces } = layoutTerm(courses, term);
  const cells = [
    ...gaps.map((gap) => ({ ...gap, kind: "gap", span: 1 })),
    ...pieces.map(({ block, course, span, startsIn }) => ({
      block,
      kind: course.level === "grundnivå" ? "open" : "solid",
      period: startsIn,
      span,
    })),
    ...clashes.map(({ block, period, together }) => ({
      block,
      kind: together ? "solid" : "clash",
      period,
      span: 1,
    })),
  ];
  return (
    <svg
      aria-hidden="true"
      className="figure"
      viewBox={`0 0 ${WIDTH * 2 + GAP} ${HEIGHT * 4 + GAP * 3}`}
    >
      {cells.map(({ block, kind, period, span }) => {
        const x = (period - 1) * (WIDTH + GAP);
        const y = (block - 1) * (HEIGHT + GAP);
        if (kind === "clash") {
          return <FigureClash key={`${period}-${block}`} top={y} x={x} />;
        }
        const inset = kind === "open" ? LINE / 2 : 0;
        return (
          <rect
            className={`figure-${kind}`}
            height={HEIGHT - inset * 2}
            key={`${period}-${block}`}
            rx={1}
            strokeWidth={kind === "open" ? LINE : 0}
            width={WIDTH * span + GAP * (span - 1) - inset * 2}
            x={x + inset}
            y={y + inset}
          />
        );
      })}
    </svg>
  );
}
