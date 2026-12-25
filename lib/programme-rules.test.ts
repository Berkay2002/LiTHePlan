import { describe, expect, it, vi } from "vitest";
import data from "@/data/programme-rules.json";
import { catalogue } from "@/lib/catalogue";
import { getProgrammeRules, getRulesNaming } from "@/lib/programme-rules";

vi.mock("server-only", () => ({}));

const shownIn = (code: string) => {
  const view = getProgrammeRules(code);
  return [
    ...(view?.groups.flatMap(({ rules }) => rules) ?? []),
    ...(view?.profiles.flatMap(({ rules }) => rules) ?? []),
  ].map(({ sv }) => sv);
};

describe("what a programme asks for", () => {
  it("covers every programme on the site", () => {
    for (const { code } of catalogue.programmes) {
      expect(getProgrammeRules(code)?.name, code).toBeTruthy();
    }
    expect(getProgrammeRules("6XXXX")).toBeNull();
  });

  it("leaves no rule out, the general ones included", () => {
    for (const { code, rules } of data.programmes) {
      const shown = new Set(shownIn(code));
      const kind = code.startsWith("6M") ? "master" : "civilingenjör";
      for (const { sv } of [...rules, ...data.common[kind].rules]) {
        expect(shown.has(sv), `${code}: ${sv.slice(0, 60)}`).toBe(true);
      }
    }
  });

  it("puts a profile's rules under that profile only", () => {
    const view = getProgrammeRules("6CDDD");
    const secure = view?.profiles.find(({ code }) => code === "DSEC");
    expect(secure?.rules.map(({ label }) => label)).toContain("1 of 2 courses");
    expect(
      view?.groups.some(({ rules }) =>
        rules.some(({ en }) => en.startsWith("Secure Systems"))
      )
    ).toBe(false);
  });

  it("names a struck-out course once, however many profiles have it", () => {
    const codes = getProgrammeRules("6CKEB")?.notGiven.map(({ code }) => code);
    expect(codes).toContain("TEIO94");
    expect(new Set(codes).size).toBe(codes?.length);
  });

  it("names the amounts from the data", () => {
    const degree = getProgrammeRules("6CDDD")?.groups[0].rules;
    expect(degree?.map(({ label }) => label)).toEqual([
      "300 hp",
      "Compulsory courses",
      "90 hp avancerad nivå",
      "30 hp in one huvudområde",
      "Huvudområde",
      "30 hp thesis",
      "45 hp mathematics",
    ]);
  });

  it("only gives names for courses that have a page here", () => {
    for (const { code } of data.programmes) {
      for (const id of Object.keys(getProgrammeRules(code)?.courses ?? {})) {
        expect(catalogue.courses.some((course) => course.id === id)).toBe(true);
      }
    }
  });
});

describe("the rules that name a course", () => {
  it("finds them, each once, with the programmes that have them", () => {
    const rules = getRulesNaming("TANA21");
    expect(rules.length).toBeGreaterThan(0);
    expect(rules[0].programmes.length).toBeGreaterThan(0);
    // Chemical and Engineering Biology write the same rule with one capital letter apart.
    expect(new Set(rules.map(({ sv }) => sv.toLowerCase())).size).toBe(
      rules.length
    );
  });

  it("is empty for a course that no rule names", () => {
    expect(getRulesNaming("XXXX00")).toEqual([]);
  });
});
