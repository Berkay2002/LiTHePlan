import type { CSSProperties } from "react";
import type { HoursRank } from "@/lib/course-page";
import type { CatalogueCourse } from "@/types/course";
import "./course-part.css";

/** Hours in one row of lines. */
const IN_ROW = 80;

/** The course's own time: one line for every hour. Heavy ones are in the timetable, thin ones are the student's own. */
export function CourseHours({
  hours,
  isAdvanced,
  rank,
}: {
  hours: CatalogueCourse["hours"];
  isAdvanced: boolean;
  rank: HoursRank | null;
}) {
  if (!hours || hours.scheduled === null || hours.self === null) {
    return null;
  }
  const { scheduled, self } = hours;
  const total = scheduled + self;
  const rows = Array.from({ length: Math.ceil(total / IN_ROW) }, (_, row) => {
    const inRow = Math.min(IN_ROW, total - row * IN_ROW);
    const heavy = Math.min(inRow, Math.max(0, scheduled - row * IN_ROW));
    return { heavy, light: inRow - heavy, row };
  });
  return (
    <section className="course-part hours" id="hours">
      <h2>{total} hours of work</h2>
      <div className="hours-body">
        <p className="hours-words">
          {scheduled > 0 ? (
            <>
              <span>
                <b>{scheduled}</b> scheduled
              </span>{" "}
              <span>
                <b>{self}</b> on your own
              </span>
            </>
          ) : (
            "None scheduled yet"
          )}
        </p>
        <div aria-hidden="true" className="hours-lines">
          {rows.map(({ heavy, light, row }) => (
            <span
              key={row}
              style={{ "--heavy": heavy, "--light": light } as CSSProperties}
            >
              <i className={isAdvanced ? "hours-solid" : "hours-open"} />
              <i className="hours-own" />
            </span>
          ))}
        </div>
        {scheduled > 0 ? (
          <p className="hours-rank">
            Preliminary, from the university’s page.
            {rank ? ` ${sayRank(rank, total)}` : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}

const sayRank = ({ fewer, more, others }: HoursRank, total: number) =>
  fewer > more
    ? `More scheduled than in ${fewer} of the ${others} other courses with ${total} hours.`
    : `Less scheduled than in ${more} of the ${others} other courses with ${total} hours.`;
