"use client";

import { PLAN_STORAGE_KEY } from "@/lib/plan-store";

/**
 * The buttons can be seen before the page's own script has started, more than a second on a slow phone. This marks a
 * button pressed in that time, in the element just before it; `CourseWays` carries the press out as soon as it can.
 * With the course already in the saved plan they would offer to add it again, so there they wait out of sight.
 */
const script = (id: string) =>
  `{const w=document.currentScript.previousElementSibling;w.onclick=function(e){var b=e.target.closest("button");if(b){this.querySelectorAll("[aria-busy]").forEach(function(o){o.removeAttribute("aria-busy")});b.setAttribute("aria-busy","true")}};try{if((localStorage.getItem("${PLAN_STORAGE_KEY}")||"").includes('"id":"${id}"'))w.dataset.waiting=""}catch(e){}}`;

export function EarlyPress({ id }: { id: string }) {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before React does
      dangerouslySetInnerHTML={{ __html: script(id) }}
      suppressHydrationWarning
      // Coming here from another page the buttons work at once, and React would warn about a script it doesn't run.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    />
  );
}
