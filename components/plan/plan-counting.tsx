import type { PlanGoals } from "@/lib/plan-goals";
import { kindOf } from "@/lib/term-names";
import { joinWords } from "./places";

const THESIS = 30;

const describeTotal = (programme: string | null, { total }: PlanGoals) => {
  if (!programme) {
    return `The thesis gives ${THESIS} hp. The courses in these three terms give the other ${total}.`;
  }
  return kindOf(programme) === "master"
    ? `Your degree is ${total + THESIS} hp. The thesis gives ${THESIS} of them, so your courses have to give ${total}.`
    : `Your degree is 300 hp. Years 1 to 3 give 180 and the thesis ${THESIS}, so these three terms have to give ${total}.`;
};

/** Where the numbers beside the sums come from, and what isn't in them. */
export function PlanCounting({
  goals,
  programme,
  voluntary,
}: {
  goals: PlanGoals;
  programme: string | null;
  /** Codes of courses that don't count in a degree. */
  voluntary: string[];
}) {
  const { advanced, area, areas, early, longerThesis } = goals;
  return (
    <details className="plan-counting">
      <summary>How this is counted</summary>
      <p>
        {describeTotal(programme, goals)}
        {longerThesis
          ? " The thesis can also be 45 or 60 hp, and then your courses have to give less."
          : null}
      </p>
      <p>
        {advanced === null
          ? "At least 90 hp of the degree must be avancerad nivå. The programme’s rules don’t say whether the thesis is part of them, so there is no number to reach here."
          : `At least ${advanced + THESIS + (early?.credits ?? 0)} hp of the degree must be avancerad nivå. The thesis gives ${THESIS} of them${early ? ` and ${early.id} in term 6 gives ${early.credits}` : ""}, so your courses have to give the other ${advanced}.`}
      </p>
      <p>
        At least {area} hp of your courses must be avancerad nivå in the
        huvudområde of your master’s degree
        {areas.length > 0 ? ` (${joinWords(areas, "or")})` : ""}.
        {areas.length === 1
          ? ""
          : " The plan shows the one where you have most."}
      </p>
      <p>
        A course that runs through both periods has half of its credits in each:
        “3 of 6 hp”.
      </p>
      {voluntary.length > 0 ? (
        <p>
          {joinWords(voluntary)}{" "}
          {voluntary.length === 1
            ? "is voluntary, so it doesn’t"
            : "are voluntary, so they don’t"}{" "}
          count in the degree or in these sums.
        </p>
      ) : null}
    </details>
  );
}
