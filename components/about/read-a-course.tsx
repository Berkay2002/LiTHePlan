import type { CSSProperties } from "react";
import { layoutTerm } from "@/components/plan/places";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";

const at = (period: number, block: number | string) =>
  ({
    "--column": period + 1,
    "--row": typeof block === "number" ? block + 1 : block,
  }) as CSSProperties;

/** Term 8 with one course that changes block, large enough to explain itself. */
export function ReadACourse({ course }: { course: Course }) {
  const { gaps, pieces, steps } = layoutTerm([course], 8);
  return (
    <div
      aria-label={`${course.id} drawn in term 8: period 1, block 4, joined to period 2, block 1.`}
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
      {steps.map(({ from, to }) => (
        <span
          className="about-step"
          key={from}
          style={at(1, `${Math.min(from, to) + 1} / ${Math.max(from, to) + 2}`)}
        />
      ))}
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
