import type { ProgrammeRules } from "@/types/programme-rules";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_MIN_AREA_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
} from "./profile-constants";
import { kindOf } from "./term-names";

/** The credits the courses in the plan have to give, when the thesis gives the rest. */
export interface PlanGoals {
  /** Null when the programme's rules don't say whether its 90 hp avancerad nivå include the thesis. */
  advanced: number | null;
  /** Of the advanced credits, inside one of `areas`. */
  area: number;
  /** The huvudområden the degree can be taken in. Empty = any. */
  areas: string[];
  /** The thesis may be longer than 30 hp, and then fewer credits have to come from courses. */
  longerThesis: boolean;
  total: number;
}

export const COMMON_GOALS: PlanGoals = {
  advanced: MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  area: MASTER_PROGRAM_MIN_AREA_CREDITS,
  areas: [],
  longerThesis: false,
  total: MASTER_PROGRAM_TARGET_CREDITS,
};

const THESIS = 30;
/** Years 1 to 3 of a civilingenjör programme. */
const FIRST_YEARS = 180;
const LONGER_THESIS = /\b45\b.*\bhp\b/;

/** What each programme's own rules ask of the courses, for the ones that say it in numbers. */
export function readGoals({
  programmes,
}: ProgrammeRules): Record<string, PlanGoals> {
  return Object.fromEntries(
    programmes.map(({ code, rules }) => {
      const total = rules.find(({ kind }) => kind === "total")?.minCredits;
      const advanced = rules.find(({ kind }) => kind === "advanced");
      const [area] = rules
        .filter(
          ({ kind, minAdvancedCredits, specialisations }) =>
            kind === "main-field" && minAdvancedCredits && !specialisations
        )
        .sort(
          (a, b) => (b.minAdvancedCredits ?? 0) - (a.minAdvancedCredits ?? 0)
        );
      const before = kindOf(code) === "master" ? THESIS : THESIS + FIRST_YEARS;
      return [
        code,
        {
          advanced:
            advanced?.minAdvancedCredits && advanced.includesThesis
              ? advanced.minAdvancedCredits - THESIS
              : null,
          area:
            (area?.minAdvancedCredits ?? COMMON_GOALS.area) -
            (area?.includesThesis ? THESIS : 0),
          areas: area?.mainFields ?? [],
          longerThesis: rules.some(
            ({ en, kind }) => kind === "thesis" && LONGER_THESIS.test(en)
          ),
          total: total ? total - before : COMMON_GOALS.total,
        },
      ];
    })
  );
}
