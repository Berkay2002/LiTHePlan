"use client";

/**
 * The page is built once for everybody, as an empty plan. Somebody who has a plan must not see that flash by:
 * this runs before the first paint, and the drawing then waits until the plan is read.
 */
const SCRIPT = `try{if(localStorage.getItem("student_profile")||localStorage.getItem("litheplan-programme")||/[?&]demo=/.test(location.search))document.documentElement.dataset.plan="saved"}catch(e){}`;

export function EarlyPlan() {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before the first paint
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      suppressHydrationWarning
      // As in EarlyChoice: a page opened from another one has its plan at once, and React would warn about the script.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    />
  );
}
