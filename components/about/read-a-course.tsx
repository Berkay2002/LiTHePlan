import type { CSSProperties } from "react";
import { layoutTerm } from "@/components/plan/places";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";
import { EXAMPLE_TERM } from "./example";

const at = (period: number, block: number | string) =>
  ({
    "--column": period + 1,
    "--row": typeof block === "number" ? block + 1 : block,
  }) as CSSProperties;

/** A term with one course that changes block, large enough to explain itself. */
export function ReadACourse({
  course,
  from,
  to,
}: {
  course: Course;
  from: number;
  to: number;
}) {
  const { gaps, pieces } = layoutTerm([course], EXAMPLE_TERM);
  return (
    <div
      aria-label={`${course.id} drawn in term ${EXAMPLE_TERM}: period 1, block ${from}, joined to period 2, block ${to}.`}
      className="about-term"
      role="img"
    >
      {STUDY_PERIODS.map((period) => (
        <span className="about-axis" key={period} style={at(period, 0)}>
          Period {period}
        </span>
      ))}
      {STUDY_BLOCKS.map((block) => (
        <span
          className="about-axis"
          data-block=""
          key={block}
          style={at(0, block)}
        >
          Block {block}
        </span>
      ))}
      {gaps.map(({ block, period }) => (
        <span
          className="about-place"
          key={`${period}-${block}`}
          style={at(period, block)}
        />
      ))}
      <span
        className="about-step"
        data-down={from < to ? "" : undefined}
        style={at(1, `${Math.min(from, to) + 1} / ${Math.max(from, to) + 2}`)}
      />
      {pieces.map(({ block, startsIn }) => (
        <span
          className="about-piece"
          key={startsIn}
          style={at(startsIn, block)}
        >
          <b>{course.id}</b>
          {course.name}
        </span>
      ))}
    </div>
  );
}
