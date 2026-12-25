"use client";

/**
 * The buttons can be seen before the page's own script has started, more than a second on a slow phone. This marks a
 * button pressed in that time, in the element just before it; `CourseWays` carries the press out as soon as it can.
 */
const SCRIPT = `document.currentScript.previousElementSibling.onclick=function(e){var b=e.target.closest("button");if(b){this.querySelectorAll("[aria-busy]").forEach(function(o){o.removeAttribute("aria-busy")});b.setAttribute("aria-busy","true")}}`;

export function EarlyPress() {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before React does
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      suppressHydrationWarning
      // Coming here from another page the buttons work at once, and React would warn about a script it doesn't run.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    />
  );
}
