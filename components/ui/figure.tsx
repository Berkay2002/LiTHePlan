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

const y = (block: number) => (block - 1) * (HEIGHT + GAP);

/** Two courses in one place: pushed apart, as in the large plan. `x` and `top` are the place's own corner. */
export function FigureClash({
  isMine,
  top,
  x,
}: {
  /** One of the two is the course the figure is about: a piece that flies to the plan starts here. */
  isMine?: boolean;
  top: number;
  x: number;
}) {
  return (
    <g className="figure-clash" data-mine={isMine ? "" : undefined}>
      <rect height={HEIGHT / 2 - 0.5} width={WIDTH * 0.75} x={x} y={top} />
      <rect
        height={HEIGHT / 2 - 0.5}
        width={WIDTH * 0.75}
        x={x + WIDTH * 0.25}
        y={top + HEIGHT / 2 + 0.5}
      />
    </g>
  );
}

/** The course's own piece in one place. */
function Mine({
  block,
  isWide,
  kind,
  period,
}: {
  block: StudyBlock;
  /** Across both periods. */
  isWide: boolean;
  kind: "open" | "solid";
  period: number;
}) {
  const width = isWide ? WIDTH * 2 + GAP : WIDTH;
  // An outline is drawn half outside its shape, so the shape is that much smaller.
  const line = kind === "solid" ? 0 : LINE;
  return (
    <rect
      className={`figure-${kind}`}
      data-mine=""
      height={HEIGHT - line}
      rx={1}
      strokeWidth={line || 1}
      width={width - line}
      x={(period - 1) * (WIDTH + GAP) + line / 2}
      y={y(block) + line / 2}
    />
  );
}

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
  const plain = course.level === "grundnivå" ? "open" : "solid";
  /** One piece across both periods, unless the plan stands in the way in one of them. */
  const runsThrough = (block: StudyBlock) =>
    STUDY_PERIODS.every(
      (period) =>
        blocks[period].includes(block) && !used.has(`${period}-${block}`)
    );
  const [from, to] = [blocks[1][0], blocks[2][0]];
  const isStep =
    blocks[1].length === 1 && blocks[2].length === 1 && from !== to;

  const places = STUDY_PERIODS.flatMap((period) =>
    STUDY_BLOCKS.map((block) => ({
      block,
      isTaken: used.has(`${period}-${block}`),
      key: `${period}-${block}`,
      period,
    }))
  );

  return (
    <svg
      aria-hidden="true"
      className="figure"
      viewBox={`0 0 ${WIDTH * 2 + GAP} ${HEIGHT * 4 + GAP * 3}`}
    >
      {places
        .filter(({ block, period }) => !blocks[period].includes(block))
        .map(({ block, isTaken, key, period }) => (
          <rect
            className={isTaken ? "figure-taken" : "figure-gap"}
            height={HEIGHT}
            key={key}
            rx={1}
            width={WIDTH}
            x={(period - 1) * (WIDTH + GAP)}
            y={y(block)}
          />
        ))}
      {places
        .filter(
          ({ block, period }) =>
            blocks[period].includes(block) &&
            !(period === 2 && runsThrough(block))
        )
        .map(({ block, isTaken, key, period }) =>
          isTaken ? (
            <FigureClash
              isMine
              key={key}
              top={y(block)}
              x={(period - 1) * (WIDTH + GAP)}
            />
          ) : (
            <Mine
              block={block}
              isWide={runsThrough(block)}
              key={key}
              kind={plain}
              period={period}
            />
          )
        )}
      {isStep ? (
        <rect
          className="figure-solid"
          height={Math.abs(to - from) * (HEIGHT + GAP) + HEIGHT}
          width={GAP}
          x={WIDTH}
          y={y(Math.min(from, to) as StudyBlock)}
        />
      ) : null}
    </svg>
  );
}
