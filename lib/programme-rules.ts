import "server-only";

import data from "@/data/programme-rules.json";
import { withApostrophes } from "@/lib/apostrophes";
import { catalogue, listedById } from "@/lib/catalogue";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { termNumber } from "@/lib/term-names";
import type {
  ProgrammeRule,
  ProgrammeRules,
  RuleKind,
} from "@/types/programme-rules";

const { common, programmes } = withApostrophes(
  data
) as unknown as ProgrammeRules;

/** One rule, ready to be read: our translation beside the university's own words. */
export interface RuleText {
  en: string;
  /** The amount or the subject in a few words, "90 hp avancerad nivå"; null when the group's title says it. */
  label: string | null;
  /** Whole sentences, except where the university itself writes a list. */
  sv: string;
  /** Only when the words stand on another page than the programme's own. */
  url?: string;
}

export interface RuleGroup {
  key:
    | "choose"
    | "common"
    | "degree"
    | "language"
    | "limits"
    | "other"
    | "profile"
    | "start";
  rules: RuleText[];
}

export interface RuleProfile {
  code: string;
  compulsory: string[];
  name: string;
  /** Compulsory or elective: the plan leaves the choice between them open. */
  oneOf: string[];
  rules: RuleText[];
}

export interface RulesView {
  /** "autumn 2024": whose plan was read. */
  admission: string;
  /** Names of the courses that the rules mention and that have a page here. */
  courses: Record<string, string>;
  groups: RuleGroup[];
  name: string;
  /** In the plan for terms 7 to 9 as compulsory, but struck through there. */
  notGiven: { code: string; name: string; term: number }[];
  profiles: RuleProfile[];
  /** What the programme's page doesn't mention. */
  silent: string[];
  /** The student's own numbers for the terms this is about: "7 to 9", or "1 to 3" in a master's programme. */
  terms: string;
  url: string;
}

const GROUP_OF: Record<RuleKind, RuleGroup["key"]> = {
  access: "start",
  advanced: "degree",
  compulsory: "degree",
  language: "language",
  limit: "limits",
  "main-field": "degree",
  maths: "degree",
  "not-together": "limits",
  "one-of": "choose",
  other: "other",
  outside: "limits",
  profile: "profile",
  thesis: "degree",
  total: "degree",
};

const GROUPS: RuleGroup["key"][] = [
  "degree",
  "profile",
  "choose",
  "limits",
  "start",
  "language",
  "other",
];

const hp = <T extends string | null>(
  amount: number | undefined,
  rest: string,
  otherwise: T
) => (amount === undefined ? otherwise : `${amount} hp ${rest}`.trim());

const labelProfile = (rule: ProgrammeRule): string | null => {
  if (rule.minElectiveCredits !== undefined) {
    return `${rule.minElectiveCredits} hp electives`;
  }
  return rule.minCredits === undefined
    ? hp(rule.minAdvancedCredits, "avancerad nivå", null)
    : `${rule.minCredits} hp`;
};

const labelChoice = ({ choose, courses = [], minCredits }: ProgrammeRule) => {
  if (choose !== undefined && courses.length > choose) {
    return `${choose} of ${courses.length} courses`;
  }
  return hp(minCredits, "from a list", null);
};

const EXCHANGE = /exchange/i;
/** The course or specialisation that a rule begins with. */
const ABOUT = /^(?:([A-Z]{3,4}\d{2,3}) |([^:.]{3,40}): )/;

/** What a rule of no other kind is about. */
const labelOther = ({ en }: ProgrammeRule) => {
  const [, course, specialisation] = ABOUT.exec(en) ?? [];
  if (course || specialisation) {
    return course ?? specialisation;
  }
  if (EXCHANGE.test(en)) {
    return "Exchange studies";
  }
  if (en.includes("bachelor’s project")) {
    return "Bachelor’s project";
  }
  if (en.includes("bachelor’s degree")) {
    return "Your bachelor’s degree";
  }
  return en.includes("as electives") ? "Electives" : "Few students";
};

/** The amount, or the subject where the rule has none. Taken from the numbers in the data, which its words are checked for. */
const labelRule = (rule: ProgrammeRule): string | null => {
  const { maxCredits, minAdvancedCredits, minCredits } = rule;
  switch (rule.kind) {
    case "total":
      return hp(minCredits, "", "The degree");
    case "advanced":
      return hp(minAdvancedCredits, "avancerad nivå", "Avancerad nivå");
    case "main-field":
      return hp(minAdvancedCredits, "in one huvudområde", "Huvudområde");
    case "compulsory":
      return "Compulsory courses";
    case "profile":
      return labelProfile(rule);
    case "thesis":
      return hp(minAdvancedCredits ?? minCredits, "thesis", "Thesis");
    case "maths":
      return hp(minCredits, "mathematics", "Mathematics");
    case "one-of":
      return labelChoice(rule);
    case "not-together":
      return "Overlapping courses";
    case "limit":
      return hp(maxCredits, "at most", "A limit");
    case "outside":
      return "Other courses";
    case "language":
      return rule.en.includes("foreign language")
        ? "A foreign language"
        : "Language of the thesis";
    case "access":
      return hp(minCredits, "needed", null);
    default:
      return labelOther(rule);
  }
};

const toText = (rule: ProgrammeRule): RuleText => ({
  en: rule.en,
  label: labelRule(rule),
  sv: rule.sv,
  ...(rule.url && { url: rule.url }),
});

const SILENT: Partial<Record<RuleKind, string>> = {
  limit: "a limit for courses in other subjects",
  "not-together": "courses that overlap",
  outside: "courses from outside the plan",
  profile: "profiles",
};

const CODES = /\b[A-Z]{3,4}\d{2,3}\b/g;

const describeAdmission = (admission = catalogue.admission) =>
  admission.replace("HT", "autumn").replace("VT", "spring");

/** What a programme asks for, or null for a programme without rules here. Only this part goes to the browser. */
export function getProgrammeRules(code: string): RulesView | null {
  const programme = programmes.find((one) => one.code === code);
  const listed = catalogue.programmes.find((one) => one.code === code);
  if (!(programme && listed)) {
    return null;
  }
  const kind = listed.kind ?? "civilingenjör";
  const general = programme.rules.filter(
    ({ specialisations }) => !specialisations
  );
  const profiles = programme.profiles.map((profile) => ({
    code: profile.code,
    compulsory: profile.compulsory,
    name: profile.name,
    oneOf: profile.oneOf,
    rules: programme.rules
      .filter(({ specialisations }) => specialisations?.includes(profile.code))
      .map((rule) => {
        const text = toText(rule);
        // Its own name stands above it already.
        return text.en.startsWith(`${profile.name}: `)
          ? {
              ...text,
              en: capitalise(text.en.slice(profile.name.length + 2)),
              label: text.label === profile.name ? null : text.label,
            }
          : text;
      }),
  }));
  const groups = GROUPS.map((key) => ({
    key,
    rules: general.filter((rule) => GROUP_OF[rule.kind] === key).map(toText),
  })).filter(
    ({ key, rules }) =>
      rules.length > 0 || (key === "profile" && profiles.length > 0)
  );
  const view = {
    admission: describeAdmission(programme.admission),
    groups: [
      ...groups,
      {
        key: "common" as const,
        rules: common[kind].rules.map(toText),
      },
    ],
    name: listed.name,
    // Two profiles can have the same course struck through in the same term.
    notGiven: (programme.notGiven ?? [])
      .filter(
        (one, index, all) =>
          all.findIndex(
            ({ code: id, term }) => id === one.code && term === one.term
          ) === index
      )
      .map(({ code: id, name, term }) => ({
        code: id,
        name,
        term: termNumber(term as MasterProgramTerm, kind),
      })),
    profiles,
    silent: (Object.keys(SILENT) as RuleKind[]).flatMap((one) =>
      programme.rules.some((rule) => rule.kind === one)
        ? []
        : (SILENT[one] ?? [])
    ),
    terms: `${termNumber(7, kind)} to ${termNumber(9, kind)}`,
    url: programme.url,
  };
  const named = new Set(JSON.stringify(view).match(CODES));
  return {
    ...view,
    courses: Object.fromEntries(
      [...named].flatMap((id) => {
        const course = listedById.get(id);
        return course ? [[id, course.name]] : [];
      })
    ),
  };
}

const capitalise = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

export interface CourseRule extends RuleText {
  /** The programmes that say this, word for word. */
  programmes: { code: string; name: string; url: string }[];
}

/** The rules of any programme that name this course, each one once however many programmes have it. */
export function getRulesNaming(courseId: string): CourseRule[] {
  const found = new Map<string, CourseRule>();
  for (const programme of programmes) {
    const listed = catalogue.programmes.find(
      ({ code }) => code === programme.code
    );
    for (const rule of programme.rules) {
      const isNamed =
        rule.courses?.includes(courseId) ||
        rule.en.includes(courseId) ||
        rule.sv.includes(courseId);
      if (listed && isNamed) {
        const key = rule.sv.toLowerCase();
        const earlier = found.get(key) ?? {
          ...toText(rule),
          programmes: [],
        };
        if (!earlier.programmes.some(({ code }) => code === listed.code)) {
          earlier.programmes.push({
            code: listed.code,
            name: listed.name,
            url: rule.url ?? programme.url,
          });
        }
        found.set(key, earlier);
      }
    }
  }
  return [...found.values()];
}

export const programmesWithRules = programmes.map(({ code }) => code);
