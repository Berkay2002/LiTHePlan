import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import rules from "@/data/programme-rules.json";
import type { ProgrammeRules } from "@/types/programme-rules";
import { readGoals } from "./plan-goals";
import { kindOf } from "./term-names";

const goals = readGoals(rules as unknown as ProgrammeRules);
it("tells the two kinds of programme apart by the code", () => {
  for (const { code, kind } of data.programmes) {
    expect(kindOf(code)).toBe(kind);
  }
});

const codes = (kind: string) =>
  data.programmes
    .filter((programme) => programme.kind === kind)
    .map(({ code }) => code);

describe("readGoals", () => {
  it("gives every civilingenjör programme 90, 60 and 30", () => {
    for (const code of codes("civilingenjör")) {
      expect(goals[code], code).toMatchObject({
        // A compulsory course in term 6 already gives 6 of them.
        advanced: code === "6CKEB" || code === "6CTMA" ? 54 : 60,
        area: 30,
        longerThesis: false,
        total: 90,
      });
    }
  });

  it("gives a master's programme what its 120 hp leave beside a 30 hp thesis", () => {
    for (const code of codes("master")) {
      expect(goals[code], code).toMatchObject({ area: 30, total: 90 });
      expect(goals[code].areas, code).toHaveLength(1);
      // The rules of Design don't say that its 90 hp avancerad nivå include the thesis.
      expect(goals[code].advanced, code).toBe(code === "6MDES" ? null : 60);
    }
  });

  it("knows the programmes where the thesis can be longer", () => {
    expect(
      Object.keys(goals)
        .filter((code) => goals[code].longerThesis)
        .sort()
    ).toEqual(["6MESD", "6METO", "6MKEM", "6MPRO"]);
  });

  it("counts only the huvudområden the degree can be taken in", () => {
    expect(goals["6CIII"].areas).toEqual(["Industriell ekonomi"]);
    expect(goals["6CDDD"].areas).not.toContain("Datavetenskap");
  });
});
