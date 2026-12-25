import { sorted, unique } from "./offerings";

/** A course by its code and its English and Swedish names. */
export interface Named {
  code: string;
  names: string[];
}

/**
 * Courses whose name is also a subject ("Solid Mechanics"), or the name of another course in years 1 to 3.
 * Their name counts only in the courses listed here, where the text plainly means the course. A code always counts.
 * Read by hand in December 2026, every pair.
 */
const ONLY_IN: Record<string, string[]> = {
  // "e.g., Machine Learning, Neural Networks and Learning Systems"; "Bayesian Learning; Machine Learning"
  TDDE01: ["TDDE07", "TDDE15", "TDDE91", "TSIT06", "TSKS18"],
  // Named among other courses, one name to a sentence
  TDDE22: ["TDDD12", "TDDD56", "TDDE66", "TDDE68"],
  // TDDE47 with the same name is the same course for other programmes
  TDDE68: ["TDDD07", "TDDD56", "TDTS06"],
  // "either via that course or studying selected material"
  TDDD14: ["TDDE66"],
  // TNM046 in Norrköping has the same name; these two are given in Linköping
  TSBK07: ["TSBB22", "TSBK03"],
  // The whole text is the name
  TDDC17: ["TDDE91", "TNM114"],
  TFFY54: ["TFYB03"],
  // "e.g. Complex analysis, Differential geometry, Functional analysis […] and/or Analytical mechanics"
  TATA45: ["TATA75", "TATA78"],
  TFYA40: ["TATA75"],
  TAMS32: ["TAMS29"],
  // "Signal Theory, Signals and Systems." and other lists of courses
  TSDT14: ["TBMT59", "TSKS25", "TSKS36", "TSRT78"],
  TSRT09: ["TSRT28"],
  // The Swedish text tells it from TMES30, "Byggnadens energisystem"
  TMES17: ["TMES21", "TMES45"],
  // "The course is also required: Computer Networking"
  TNK108: ["TNK115"],
  TMQU46: ["TFTB60"],
  TKMJ24: ["TKMJ31", "TKMJ35", "TKMJ39", "TKMJ47", "TKMJ48", "TKMJ59"],
  // TKMJ48 asks for "industrial Ecology", which is TKMJ35 and TKMJ55 in English
  TKMJ55: [],
  TPPE13: ["TPMM04", "TPPE16", "TPPE73", "TPPE74", "TPPE76", "TPPE78"],
  TMKT57: ["TMKU01"],
  TNM061: ["TNM116"],
  TSBB08: ["TSBB19"],
  TFTB55: ["TFTB46"],
  TMMV01: ["TMAL06", "TMAL51"],
  TSTE86: ["TSEK37"],
  // Knowledge of the subject wherever they stand
  NBIB55: [],
  TATA27: [],
  TBMT44: [],
  TDDC88: [],
  TDDD25: [],
  TDDD72: [],
  TDDD97: [],
  TDDE70: [],
  TDTS06: [],
  TDTS08: [],
  TEIO19: [],
  TFKE59: [],
  TFTB35: [],
  TFYA43: [],
  TFYA90: [],
  TFYB11: [],
  THEN18: [],
  TMES21: [],
  TMHL22: [],
  TMHL41: [],
  TMMS21: [],
  TMMV18: [],
  TND004: [],
  TSEI50: [],
  TSIN02: [],
  TSIT02: [],
};
/** Named, but as something else. */
const NOT_IN: Record<string, string[]> = {
  // "Thermodynamics and statistical mechanics (TFYA12)": an older course
  TFYB14: ["TFYA90"],
};

const CODE = /^[A-ZÅÄÖ]{3,4}\d{2,3}$/;
const literally = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The courses a text under "Prerequisites" names, by code or exact name: whole words, the longest name first, so that
 * "Introduction to Artificial Intelligence" is never "Artificial Intelligence". `known` holds the courses of years 1 to 3
 * too: they are recognised and left out, and a name they share with one of ours counts only where `ONLY_IN` says so.
 */
export function namedCourses(
  code: string,
  texts: string[],
  known: Named[],
  inCatalogue: Set<string>
): string[] {
  const owners = new Map<string, string[]>();
  for (const one of known) {
    for (const name of unique([one.code, ...one.names])) {
      const key = name.toLowerCase();
      owners.set(key, unique([...(owners.get(key) ?? []), one.code]));
    }
  }
  const names = [...owners.keys()].sort((a, b) => b.length - a.length);
  const found: string[] = [];
  for (const text of texts) {
    let rest = text;
    for (const name of names) {
      rest = rest.replace(
        new RegExp(`(?<![\\p{L}\\d])${literally(name)}(?![\\p{L}\\d])`, "giu"),
        () => {
          const all = owners.get(name) ?? [];
          const byCode = CODE.test(name.toUpperCase());
          const ours = all.filter((other) => inCatalogue.has(other));
          for (const other of ours) {
            const only = ONLY_IN[other];
            if (
              byCode ||
              (only
                ? only.includes(code)
                : all.length === 1 && !NOT_IN[other]?.includes(code))
            ) {
              found.push(other);
            }
          }
          return "·";
        }
      );
    }
  }
  return sorted(unique(found.filter((other) => other !== code)));
}

/** Stops the build where a course would build on itself through others. The university's texts have no such circle. */
export function refuseCircles(buildsOn: Map<string, string[]>) {
  const done = new Set<string>();
  const visit = (code: string, path: string[]) => {
    if (path.includes(code)) {
      throw new Error(
        `Courses that build on each other: ${[...path.slice(path.indexOf(code)), code].join(" > ")}`
      );
    }
    if (!done.has(code)) {
      for (const other of buildsOn.get(code) ?? []) {
        visit(other, [...path, code]);
      }
      done.add(code);
    }
  };
  for (const code of buildsOn.keys()) {
    visit(code, []);
  }
}
