"use client";

import type { CourseQuery } from "@/lib/course-query";
import type { ActiveFilter } from "./active-filters";

/** The open number, at zero, and the ways on from there with what each of them gives. */
export function NothingFound({
  countWith,
  filters,
  fits,
  isPlace,
  onChange,
  onFits,
  onReset,
  text,
}: {
  countWith: (change: Partial<CourseQuery>) => number | null;
  filters: ActiveFilter[];
  fits: boolean;
  /** The list is about one open place in the plan, and nothing else narrows it. */
  isPlace: boolean;
  onChange: (change: Partial<CourseQuery>) => void;
  onFits: (fits: boolean) => void;
  onReset: () => void;
  text: string;
}) {
  const ways = [
    ...filters,
    ...(text
      ? [{ label: `“${text}”`, without: { text: "" } as Partial<CourseQuery> }]
      : []),
  ]
    .map((filter) => ({ ...filter, count: countWith(filter.without) ?? 0 }))
    .filter(({ count }) => count > 0);
  return (
    <div className="nothing">
      <p className="nothing-count">
        <b>0</b> {fits ? "fit" : "courses"}
      </p>
      <div className="nothing-ways">
        <p>
          {isPlace
            ? `No course ${fits ? "fits this place without a clash" : "is given at this time"}.`
            : describeMiss(text, filters.length)}
        </p>
        {ways.map(({ count, label, without }) => (
          <button
            className="text-link"
            key={label}
            onClick={() => onChange(without)}
            type="button"
          >
            Without {label}: {count} {count === 1 ? "course" : "courses"}
          </button>
        ))}
        {fits ? (
          <button
            className="text-link"
            onClick={() => onFits(false)}
            type="button"
          >
            Also show courses that clash
          </button>
        ) : null}
        <button className="text-link" onClick={onReset} type="button">
          Clear search and filters
        </button>
      </div>
    </div>
  );
}

function describeMiss(text: string, filterCount: number) {
  if (!text) {
    return "No course matches all of this.";
  }
  return filterCount > 0
    ? `No course matches “${text}” and the filters.`
    : `No course has “${text}” in its code, name, subject or examiner. Names can be searched in English and Swedish.`;
}
