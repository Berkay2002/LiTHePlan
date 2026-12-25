import type { Programme } from "./course";

/** What a rule is about. The app shows the words; these help it to group and to do the few sums that are certain. */
export type RuleKind =
  | "total" // credits for the whole degree
  | "advanced" // credits at avancerad nivå
  | "main-field" // credits inside a huvudområde
  | "compulsory" // the compulsory courses
  | "profile" // following a profile, and how much of it
  | "one-of" // choose from named courses
  | "not-together" // only one of the named courses counts
  | "limit" // at most so many credits of something
  | "outside" // courses from outside the programme's own plan
  | "language"
  | "maths"
  | "thesis"
  | "access" // what must be done before a term or a course
  | "other";

/** One requirement, in the university's words. Numbers and codes are filled in only when those words say them. */
export interface ProgrammeRule {
  /** How many of `courses` must be chosen. */
  choose?: number;
  /** Course codes the rule names, or the ones the plan marks O/V when the rule refers to that mark. */
  courses?: string[];
  /** Our translation, not the university's. */
  en: string;
  /** The heading on the page under which the words stand. */
  heading: string;
  /** The credits count the thesis (30 hp) too. */
  includesThesis?: boolean;
  kind: RuleKind;
  /** The rule counts credits in one of these huvudområden. */
  mainFields?: string[];
  maxCredits?: number;
  /** At least so many credits at avancerad nivå. */
  minAdvancedCredits?: number;
  /** At least so many credits, at any level: of the listed `courses`, or else of the whole profile or degree. */
  minCredits?: number;
  /** At least so many credits of the profile's electives, on top of its compulsory courses. */
  minElectiveCredits?: number;
  /** Specialisation codes, when the rule is for some profiles only. */
  specialisations?: string[];
  /** The exact words, in English where the source has no Swedish. " … " stands where something in between is left out. */
  sv: string;
  /** Only when the words stand on another page than the programme's own. */
  url?: string;
}

/** `data/rules/<programme>.json`: read by hand, checked against the page by `bun run data:build`. */
export interface RuleSource {
  admission: string;
  /** The huvudområden the degree can be taken in, by their names on the course pages. */
  mainFields: string[];
  programme: string;
  /** Things a reader must know that are not rules: contradictions in the source, doubts. Not for the app. */
  remarks?: string[];
  rules: ProgrammeRule[];
  /** The page the words stand on: the Swedish one, except for 6MELE, whose rules are written in English only. */
  url: string;
}

/** `data/programme-rules.json`. For the server: a page sends only its own programme's part to the browser. */
export interface ProgrammeRules {
  builtAt: string;
  /** The university's general rules, the same for every programme of the kind, and a page they stand on. */
  common: Record<
    NonNullable<Programme["kind"]>,
    { rules: ProgrammeRule[]; url: string }
  >;
  programmes: {
    admission: string;
    code: string;
    mainFields: string[];
    /** Compulsory, or one to choose from (C/E), in the plan for terms 7 to 9 but struck through there: not given. */
    notGiven?: {
      code: string;
      ecv: string;
      name: string;
      nameSv: string;
      specialisation: string | null;
      term: number;
    }[];
    profiles: {
      code: string;
      /** Marked compulsory for the profile in terms 7 to 9. */
      compulsory: string[];
      name: string;
      nameSv?: string;
      /** Marked "compulsory or elective": the rules say how many of them, when anything does. */
      oneOf: string[];
    }[];
    rules: ProgrammeRule[];
    url: string;
  }[];
}
