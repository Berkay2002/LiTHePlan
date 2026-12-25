"use client";

import type { ReactNode } from "react";
import { usePlan } from "@/components/plan/plan-provider";

/**
 * The visitor's own programme stands open. The others are one press away, and all of them for
 * somebody who chose none, unless there is one line only.
 */
export function OwnFirst({
  children,
  rows,
}: {
  /** Says in one line what the course is in all of them. */
  children: ReactNode;
  rows: { codes: string[]; row: ReactNode }[];
}) {
  const { programme } = usePlan();
  const own =
    rows.length === 1
      ? rows[0]
      : rows.find(({ codes }) => programme && codes.includes(programme));
  const others = rows.filter((one) => one !== own);
  return (
    <div className="programmes">
      {own ? <ul className="course-programmes">{own.row}</ul> : children}
      {others.length > 0 ? (
        <details>
          <summary>
            <span className="when-shut">
              {own
                ? `In ${others.flatMap(({ codes }) => codes).length + own.codes.length - 1} more`
                : "Show each programme"}
            </span>
            <span className="when-open">
              {own ? "Hide the others" : "Hide each programme"}
            </span>
          </summary>
          <ul className="course-programmes">{others.map(({ row }) => row)}</ul>
        </details>
      ) : null}
    </div>
  );
}
