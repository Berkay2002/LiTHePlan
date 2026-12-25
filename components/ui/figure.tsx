import type { MasterProgramTerm } from "@/lib/profile-constants";
import {
  getCourseBlocksForPeriod,
  STUDY_BLOCKS,
  STUDY_PERIODS,
  type StudyBlock,
} from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";

const WIDTH = 24;
const HEIGHT = 8;
const GAP = 2;
const LINE = 1.5;

/**
 * One term, two periods wide and four blocks high, with the time a course takes drawn in it.
 * `taken` holds the places the plan already uses, as "period-block".
 */
export function CourseFigure({
  course,
  taken,
  term,
}: {
  course: Course;
  taken?: string;
  term: MasterProgramTerm;
}) {
  const used = new Set(taken?.split(" "));
  const blocks = {
    1: getCourseBlocksForPeriod(course, 1, term),
    2: getCourseBlocksForPeriod(course, 2, term),
  };
  const isOpen = course.level === "grundnivå";
  const y = (block: number) => (block - 1) * (HEIGHT + GAP);
  /** One piece across both periods, unless the plan stands in the way in one of them. */
  const runsThrough = (block: StudyBlock) =>
    STUDY_PERIODS.every(
      (period) =>
        blocks[period].includes(block) && !used.has(`${period}-${block}`)
    );
  const [from, to] = [blocks[1][0], blocks[2][0]];
  const isStep =
    blocks[1].length === 1 && blocks[2].length === 1 && from !== to;

  return (
    <svg
      aria-hidden="true"
      className="figure"
      viewBox={`0 0 ${WIDTH * 2 + GAP} ${HEIGHT * 4 + GAP * 3}`}
    >
      {STUDY_PERIODS.map((period) =>
        STUDY_BLOCKS.map((block) => {
          const x = (period - 1) * (WIDTH + GAP);
          const isMine = blocks[period].includes(block);
          const isTaken = used.has(`${period}-${block}`);
          if (!isMine) {
            return (
              <rect
                className={isTaken ? "figure-taken" : "figure-gap"}
                height={HEIGHT}
                key={`${period}-${block}`}
                rx={1}
                width={WIDTH}
                x={x}
                y={y(block)}
              />
            );
          }
          if (runsThrough(block) && period === 2) {
            return null;
          }
          const width = runsThrough(block) ? WIDTH * 2 + GAP : WIDTH;
          const plain = isOpen ? "open" : "solid";
          const kind = isTaken ? "clash" : plain;
          return (
            <rect
              className={`figure-${kind}`}
              data-mine=""
              height={kind === "solid" ? HEIGHT : HEIGHT - LINE}
              key={`${period}-${block}`}
              rx={1}
              strokeWidth={LINE}
              width={kind === "solid" ? width : width - LINE}
              x={kind === "solid" ? x : x + LINE / 2}
              y={kind === "solid" ? y(block) : y(block) + LINE / 2}
            />
          );
        })
      )}
      {isStep ? (
        <rect
          className="figure-solid"
          height={Math.abs(to - from) * (HEIGHT + GAP) + HEIGHT}
          width={GAP}
          x={WIDTH}
          y={y(Math.min(from, to))}
        />
      ) : null}
    </svg>
  );
}
