"use client";

/**
 * The page is built once for everybody, with the choice of programme on it. Somebody who chose long ago, or follows a
 * link to a search, must not see that choice flash by: this runs before the first paint and hides it. The list of all
 * courses begins with the ones that stand under the choice, so there they are all that is left of it.
 */
const SCRIPT = `try{var p=new URLSearchParams(location.search);p.delete("demo");var s=localStorage.getItem("litheplan-programme");if(p.size||s)document.documentElement.dataset.list=!s&&p.size===1&&p.has("all")?"all":"courses"}catch(e){}`;

export function EarlyChoice() {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, and the only way to run before the first paint
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
      suppressHydrationWarning
      // Coming here from another page there is nothing to hide, and React would warn about a script it doesn't run.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    />
  );
}
