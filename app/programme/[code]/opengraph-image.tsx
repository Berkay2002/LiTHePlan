import { notFound } from "next/navigation";
import { getProgramme, listedCourses } from "@/lib/catalogue";
import {
  countCourses,
  isMust,
  layTerm,
  listPlanned,
  type PlannedCourse,
  type ScheduleRow,
} from "@/lib/programme-page";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  sharePicture,
} from "@/lib/share-picture";
import { termNumber } from "@/lib/term-names";

export const alt =
  "The programme’s name, and every course in its plan as a line at the time it takes.";
export const contentType = "image/png";
export const size = SHARE_SIZE;
/** Drawn when a link is first shared, then kept. */
export const dynamic = "force-static";

const FIGURE = { height: 430, seam: 28, width: 640 };
const PERIOD_SEAM = 8;
/** How many lines high a compulsory course is, and the air under each block. */
const MUST = 4;
const AIR = 3;

const linesIn = (courses: PlannedCourse[]) =>
  courses.reduce((sum, course) => sum + (isMust(course) ? MUST : 1), 0);

const heightOf = ({ both, first, second }: ScheduleRow) =>
  linesIn(both) + Math.max(linesIn(first), linesIn(second)) + AIR;

function Lines({
  courses,
  unit,
  width,
}: {
  courses: PlannedCourse[];
  unit: number;
  width: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width }}>
      {courses.map((course) => (
        <div
          key={course.id}
          style={{
            background: course.isAdvanced
              ? SHARE_COLOURS.ink
              : SHARE_COLOURS.sheet,
            border: `${isMust(course) ? 3 : 1.5}px solid ${SHARE_COLOURS.ink}`,
            borderRadius: isMust(course) ? 3 : 0,
            height: unit * (isMust(course) ? MUST : 1) - unit * 0.4,
            marginBottom: unit * 0.4,
            width,
          }}
        />
      ))}
    </div>
  );
}

const nameSize = (name: string) => {
  if (name.length <= 26) {
    return 64;
  }
  // A word of 15 letters is wider than the column at 54.
  return name.length <= 44 && !/\S{15}/.test(name) ? 54 : 44;
};

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const programme = getProgramme((await params).code.toUpperCase());
  if (!programme) {
    notFound();
  }
  const { code, kind, name, nameSv } = programme;
  const courses = listPlanned(listedCourses, code);
  const terms = [...new Set(courses.map(({ term }) => term))].sort();
  const drawings = terms.map((term) => ({
    rows: layTerm(courses.filter((course) => course.term === term)),
    term,
  }));
  const heights = [0, 1, 2, 3].map((row) =>
    Math.max(...drawings.map(({ rows }) => heightOf(rows[row])))
  );
  const unit = Math.min(
    12,
    FIGURE.height / heights.reduce((sum, height) => sum + height, 0)
  );
  const width =
    (FIGURE.width - FIGURE.seam * (terms.length - 1)) / terms.length;
  const column = (width - PERIOD_SEAM) / 2;

  return sharePicture(
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        width: "100%",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 416 }}>
        <ShareLogo />
        <div
          style={{
            fontSize: nameSize(name),
            fontWeight: 700,
            letterSpacing: -1,
            lineHeight: 1,
            marginTop: 52,
          }}
        >
          {name.replaceAll("'", "’")}
        </div>
        <div
          style={{
            fontSize: nameSv.length > 60 || name.length > 44 ? 28 : 36,
            fontWeight: 300,
            lineHeight: 1.1,
            marginTop: 14,
          }}
        >
          {nameSv}
        </div>
        <div
          style={{ color: SHARE_COLOURS.soft, fontSize: 28, marginTop: "auto" }}
        >
          Unofficial, not from the university
        </div>
      </div>
      <div style={{ display: "flex", gap: FIGURE.seam, width: FIGURE.width }}>
        {drawings.map(({ rows, term }) => (
          <div
            key={term}
            style={{ display: "flex", flexDirection: "column", width }}
          >
            <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1 }}>
              {`Term ${termNumber(term, kind)}`}
            </div>
            <div
              style={{
                color: SHARE_COLOURS.soft,
                fontSize: 26,
                lineHeight: 1,
                marginBottom: 18,
                marginTop: 8,
              }}
            >
              {`${countCourses(courses.filter((one) => one.term === term))} courses`}
            </div>
            {rows.map(({ block, both, first, second }, index) => (
              <div
                key={block}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  height: heights[index] * unit,
                }}
              >
                <Lines courses={both} unit={unit} width={width} />
                <div style={{ display: "flex", gap: PERIOD_SEAM }}>
                  <Lines courses={first} unit={unit} width={column} />
                  <Lines courses={second} unit={unit} width={column} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
