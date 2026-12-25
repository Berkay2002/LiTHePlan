"use client";

import { shortenProgramme } from "@/lib/programme-search";
import type { ProgrammeOption } from "./programme-choice";

/**
 * The page is built once for everybody, with the choice of programme on it. Somebody who chose long ago, or follows a
 * link to a search, must not see that choice flash by: this runs before the first paint and hides it. The list of all
 * courses begins with the ones that stand under the choice, so there they are all that is left of it.
 */
const SCRIPT = `try{let p=new URLSearchParams(location.search);p.delete("demo");const s=localStorage.getItem("litheplan-programme");if(p.size||s)document.documentElement.dataset.list=!s&&p.size===1&&p.has("all")?"all":"courses"}catch(e){}`;

export function EarlyChoice() {
  const isServer = typeof window === "undefined";
  return (
    <>
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before the first paint
        dangerouslySetInnerHTML={{ __html: SCRIPT }}
        suppressHydrationWarning
        // Coming here from another page there is nothing to hide, and React would warn about a script it doesn't run.
        type={isServer ? "text/javascript" : "text/plain"}
      />
      {/* The whole list, on its way while the scripts still load. Only in this page's own file: other pages fetch a
          link's page ahead, and would load the list a second time. */}
      {isServer ? (
        <link
          as="fetch"
          crossOrigin="anonymous"
          fetchPriority="low"
          href="/courses.json"
          rel="preload"
        />
      ) : null}
    </>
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
  const script = `try{const h=document.currentScript.parentNode,p=new URLSearchParams(location.search),n=${names}[p.get("programme")||localStorage.getItem("litheplan-programme")];if(n)h.querySelector("h2").textContent=n;if(p.get("q"))h.dataset.text=""}catch(e){}`;
  return (
    <div className="list-head early-head" suppressHydrationWarning>
      <div className="list-top">
        <div className="list-title">
          <h2 suppressHydrationWarning>All programmes</h2>
          <span aria-hidden="true" className="text-link">
            Change
          </span>
        </div>
        <p className="list-count">Loading the courses</p>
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
