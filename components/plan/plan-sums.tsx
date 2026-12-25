import type { ReactNode } from "react";
import type { PlanGoals } from "@/lib/plan-goals";
import type { ProfileEvaluation } from "@/lib/profile-evaluation";

const PIECE = 6;

/** The plan's credits as pieces of 6 hp: solid for avancerad nivå, outlined for grundnivå, a line for what is left. */
function Pieces({
  advanced,
  needed,
  total,
}: {
  advanced: number;
  needed: number;
  total: number;
}) {
  const count = Math.ceil(Math.max(needed, total) / PIECE);
  const kindOf = (start: number) => {
    if (start + PIECE <= advanced) {
      return "solid";
    }
    return start + PIECE <= total ? "open" : "gap";
  };
  return (
    <div
      aria-hidden="true"
      className="sum-pieces"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: count }, (_, index) => {
        const start = index * PIECE;
        const kind = kindOf(start);
        const part = Math.max(0, total - start) / PIECE;
        return (
          <span data-kind={kind} key={start}>
            {kind === "gap" && part > 0 ? (
              <i style={{ width: `${part * 100}%` }} />
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

function Sum({
  children,
  className,
  value,
}: {
  children: ReactNode;
  className: string;
  value: number;
}) {
  return (
    <p className={`sum ${className}`}>
      <b>{value}</b> <span>{children}</span>
    </p>
  );
}

/** A narrow column breaks the line before the number, never after it. */
export const Needed = ({ hp }: { hp: number }) => (
  <>
    , <span className="whitespace-nowrap">{hp} needed</span>
  </>
);

/** The best huvudområde among those the student's degree can be taken in. */
export const findArea = (
  { advancedByArea }: ProfileEvaluation,
  { areas }: PlanGoals
) =>
  advancedByArea.find(({ area }) => areas.length === 0 || areas.includes(area));

export const hasReached = (evaluation: ProfileEvaluation, goals: PlanGoals) =>
  goals.advanced !== null &&
  evaluation.totalCredits >= goals.total &&
  evaluation.advancedCredits >= goals.advanced &&
  (findArea(evaluation, goals)?.credits ?? 0) >= goals.area;

/** The three sums a degree asks for: all credits, avancerad nivå, and one huvudområde. */
export function PlanSums({
  evaluation,
  goals,
}: {
  evaluation: ProfileEvaluation;
  goals: PlanGoals;
}) {
  const { advancedCredits, totalCredits } = evaluation;
  const area = findArea(evaluation, goals);
  const areaName =
    area?.area ??
    (goals.areas.length === 1 ? goals.areas[0] : "one huvudområde");
  return (
    <div className="sums">
      <div className="sum-all">
        <Sum className="sum-total" value={totalCredits}>
          {totalCredits > goals.total
            ? `hp, ${goals.total} needed`
            : `of ${goals.total} hp`}
        </Sum>
        <Pieces
          advanced={advancedCredits}
          needed={goals.total}
          total={totalCredits}
        />
      </div>
      <div className="sum-parts">
        <Sum className="sum-advanced" value={advancedCredits}>
          hp avancerad nivå
          {goals.advanced === null ? null : <Needed hp={goals.advanced} />}
        </Sum>
        <Sum className="sum-area" value={area?.credits ?? 0}>
          hp in {areaName}
          <Needed hp={goals.area} />
        </Sum>
      </div>
    </div>
  );
}
