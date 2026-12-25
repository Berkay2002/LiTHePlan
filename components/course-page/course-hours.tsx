import type { CSSProperties } from "react";
import type { HoursRank } from "@/lib/course-page";
import type { CatalogueCourse } from "@/types/course";

/** Hours in one row of lines on a phone. A computer puts two such rows side by side. */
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
      <div
        className="hours-body"
        style={{ "--scheduled": Math.min(scheduled, 160) } as CSSProperties}
      >
        <p className="hours-words">
          <span>
            <b>{scheduled}</b> scheduled
          </span>{" "}
          <span>
            <b>{self}</b> on your own
          </span>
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
        {rank ? (
          <p className="hours-rank">
            {rank.fewer > rank.more
              ? `More of it scheduled than in ${rank.fewer} of the ${rank.others} other courses with ${total} hours.`
              : `Less of it scheduled than in ${rank.more} of the ${rank.others} other courses with ${total} hours.`}
          </p>
        ) : null}
      </div>
    </section>
  );
}
