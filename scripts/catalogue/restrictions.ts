import type { CoursePage } from "./parse-course";

// No word boundary before it: TMES21's page says "ellerTMES31"
const CODE = /(?<![A-ZÅÄÖ\d])[A-ZÅÄÖ]{3,4}\d{2,3}(?!\d)/g;
const SECTIONS = ["Specific information", "Särskild information"];

/** Every way the university says that two courses can't both count in a degree. */
const EXCLUDES = [
  /\bmay not be part of the same degree\b/i,
  // "can no be included": TDDE80 and TDDE81
  /\b(?:can ?not?|may not|is not allowed|not be)\b.*\b(?:degree|diploma)\b.*\b(?:as|with)\b/i,
  /\bf[åö]r? (?:ej|inte) ingår? i (?:samma examen som|examen (?:tillsammans med|samtidigt som))/i,
  /\bkan (?:ej|inte) ingår? i (?:samma examen som|examen (?:tillsammans med|samtidigt som))/i,
];
/** Without a code on the course pages; the syllabus of 6METO names the two. */
const ONE_INTERNSHIP =
  /\bonly one internship course can be\b|\bendast en praktikkurs kan\b/i;
const INTERNSHIPS = ["NBID72", "NBID86"];
const DEGREE = /\b(?:examen|degree|diploma)\b/i;
const COORDINATED = [
  /\bsamordnas och kan läsas samtidigt\b/i,
  /\bcoordinated\b/i,
];
/** Sentences that name another course without forbidding the pair in a degree. */
const HARMLESS = [
  /\b(?:ersätter|replaces)\b/i,
  /\b(?:replaced by|ersättas av|ersätts av) (?:an elective|valbar)/i,
  // TDDD55 in English; the Swedish page says outright that the two can't share a degree
  /^Overlapping course contents:/i,
  // TBMI28, TFTB56: which course is compulsory in which specialisation
  / är kursen \w+ obligatorisk\b|\bthe course \w+ is compulsory\b/i,
];

export interface Restrictions {
  coordinatedWith: string[];
  excludes: string[];
  /** Sentences that name a course or speak of the degree, and that no rule above knows. The build stops on them. */
  unknown: string[];
}

/** Reads the page's free text sentence by sentence; every one that names another course or a degree must be understood. */
export function readRestrictions({
  code,
  sections,
}: Pick<CoursePage, "code" | "sections">): Restrictions {
  const found = {
    coordinatedWith: new Set<string>(),
    excludes: new Set<string>(),
    unknown: [] as string[],
  };
  const sentences = SECTIONS.flatMap((name) =>
    (sections[name] ?? "").split(/\n|(?<=[.!?])\s+(?=[A-ZÅÄÖ])/)
  );
  for (const sentence of sentences) {
    const named = ONE_INTERNSHIP.test(sentence)
      ? INTERNSHIPS
      : [...sentence.matchAll(CODE)].map(([match]) => match);
    const codes = named.filter((other) => other !== code);
    const says = (patterns: RegExp[]) =>
      patterns.some((pattern) => pattern.test(sentence));
    if (codes.length === 0 && !DEGREE.test(sentence)) {
      continue;
    }
    if (codes.length > 0 && says([...EXCLUDES, ONE_INTERNSHIP])) {
      for (const other of codes) {
        found.excludes.add(other);
      }
    } else if (codes.length > 0 && says(COORDINATED)) {
      for (const other of codes) {
        found.coordinatedWith.add(other);
      }
    } else if (!says(HARMLESS)) {
      found.unknown.push(sentence);
    }
  }
  return {
    coordinatedWith: [...found.coordinatedWith],
    excludes: [...found.excludes],
    unknown: found.unknown,
  };
}
