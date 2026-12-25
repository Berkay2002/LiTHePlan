"use client";

import { shortenProgramme } from "@/lib/programme-search";
import type { ProgrammeOption } from "./programme-choice";

/**
 * The page is built once for everybody, with the choice of programme on it. Somebody who chose long ago, or follows a
 * link to a search, must not see that choice flash by: this runs before the first paint and hides it. The list of all
 * courses begins with the ones that stand under the choice, so there they are all that is left of it.
 *
 * It also sends for the list, which `PlanProvider` then takes over. Not with a preload: Safari doesn't recognise it
 * and loads everything twice.
 */
const SCRIPT = `(window.earlyCourses=fetch("/courses.json",{priority:"low"})).catch(()=>{});try{let p=new URLSearchParams(location.search);p.delete("demo");const s=localStorage.getItem("litheplan-programme");if(p.size||s)document.documentElement.dataset.list=!s&&p.size===1&&p.has("all")?"all":"courses"}catch(e){}`;

export function EarlyChoice() {
  const isServer = typeof window === "undefined";
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before the first paint
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      suppressHydrationWarning
      // Coming here from another page there is nothing to hide, and React would warn about a script it doesn't run.
      type={isServer ? "text/javascript" : "text/plain"}
    />
  );
}

/**
 * The head of the list while the scripts are on their way: the programme's name, and the room the rest will take. The
 * server doesn't know the programme, since the page is the same file for everybody, so this writes it before the paint.
 */
export function EarlyHead({ programmes }: { programmes: ProgrammeOption[] }) {
  const names = JSON.stringify(
    Object.fromEntries(
      programmes.map(({ code, name }) => [code, shortenProgramme(name)])
    )
  );
  const script = `try{const h=document.currentScript.parentNode,p=new URLSearchParams(location.search),n=${names}[p.get("programme")||!p.has("all")&&localStorage.getItem("litheplan-programme")];if(p.has("maybe")||n)h.querySelector("h2").textContent=p.has("maybe")?"Maybe":n;if(p.get("q"))h.dataset.text=""}catch(e){}`;
  return (
    <div className="list-head early-head" suppressHydrationWarning>
      <div className="list-top">
        <div className="list-what">
          <div className="list-title">
            <h2 suppressHydrationWarning>All programmes</h2>
            <span aria-hidden="true" className="text-link">
              Change
            </span>
          </div>
          <p className="list-count">Loading</p>
        </div>
      </div>
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: names from our own data, see above
        dangerouslySetInnerHTML={{ __html: script }}
        suppressHydrationWarning
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      />
    </div>
  );
}
