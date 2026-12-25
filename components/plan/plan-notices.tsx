"use client";

import { usePlan } from "./plan-provider";

/** What went wrong with saving, reading or loading. Nothing at all when nothing did. */
export function PlanNotices() {
  const { coursesFailed, retryCourses, saved, unreadable } = usePlan();
  return (
    <>
      {saved ? null : (
        <p className="notice">
          This browser doesn’t let the page save. Copy the link to keep the
          plan.
        </p>
      )}
      {unreadable ? (
        <p className="notice">
          Something in your saved plan couldn’t be read, and isn’t shown here.
          This browser keeps a copy of all of it.
        </p>
      ) : null}
      {coursesFailed ? (
        <p className="notice">
          The course list didn’t load. Your plan is here as you saved it, but
          not what fits.{" "}
          <button className="text-link" onClick={retryCourses} type="button">
            Try again
          </button>
        </p>
      ) : null}
    </>
  );
}
