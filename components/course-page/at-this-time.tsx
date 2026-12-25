"use client";

import Link from "next/link";
import { usePlan } from "@/components/plan/plan-provider";
import { type Counts, countFor } from "@/lib/course-beside";

/** The way to all courses at one time, with as many as the planner lists for this visitor. */
export function AtThisTime({
  counts,
  href,
  isMore = false,
  period,
}: {
  counts: Counts;
  href: string;
  /** One of them stands above it, and isn't counted. */
  isMore?: boolean;
  /** Said where two of these stand beside each other. */
  period?: number;
}) {
  const count = countFor(counts, usePlan().programme);
  if (count === 0) {
    return null;
  }
  return isMore ? (
    <Link className="beside-more" href={href} prefetch={false}>
      and {count} more
      {period ? ` in period ${period}` : null}
    </Link>
  ) : (
    <Link href={href} prefetch={false}>
      <b>{count}</b> {count === 1 ? "course" : "courses"} at this time
    </Link>
  );
}
