import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { planFromLink, planFromRow, type SharedPlan } from "@/lib/shared-plan";

vi.mock("server-only", () => ({}));

const ids = (plan: SharedPlan | null) =>
  plan &&
  MASTER_PROGRAM_TERMS.map((term) => plan.terms[term].map(({ id }) => id));

const readFixture = (name: string) =>
  JSON.parse(
    readFileSync(
      path.join(
        import.meta.dirname,
        `../tests/fixtures/saved-plans/${name}.json`
      ),
      "utf8"
    )
  );

const rowOf = (profile_data: unknown, name: string | null = null) => ({
  name,
  profile_data,
  updated_at: "2025-10-01T10:00:00Z",
});

describe("a plan in a link", () => {
  it("has its courses, programme and nothing gone", () => {
    const plan = planFromLink("6CDDD_7-TDDE01_9-TDDE15");
    expect(ids(plan)).toEqual([["TDDE01"], [], ["TDDE15"]]);
    expect(plan?.programme?.code).toBe("6CDDD");
    expect(plan?.complete).toBe(true);
    expect(plan?.gone).toEqual([]);
  });

  it("names a removed course with its reason, and an unknown one without", () => {
    const plan = planFromLink("7-TANA09-TXYZ99");
    expect(ids(plan)).toEqual([[], [], []]);
    expect(plan?.gone).toMatchObject([
      { id: "TANA09", replacedBy: "TANA24", term: 7 },
      { id: "TXYZ99", name: null, reason: null },
    ]);
  });

  it("keeps the chosen occasion of a course that is given twice", () => {
    const [first] = planFromLink("7-TEAE01.2")?.terms[7] ?? [];
    expect(first.offerings?.[0].periods[1]).toBeUndefined();
    expect(first.offerings?.[0].periods[2]).toBeDefined();
  });

  it("has a master's student's own terms", () => {
    const course = planFromLink("6MDAV_9-TDTS08")?.terms[9][0];
    expect(course?.offerings?.some(({ term }) => term === 9)).toBe(true);
  });

  it("is null when there is no course", () => {
    expect(planFromLink("hejsan")).toBeNull();
    expect(planFromLink("7_8_9")).toBeNull();
  });
});

describe("a plan in the database", () => {
  it.each([
    "1-2025-07-31-practice-courses",
    "2-2025-08-02-first-real-courses",
    "3-2025-09-28-pace-as-number",
    "4-2025-11-01-pace-as-text",
    "5-2026-12-25-with-offerings",
  ])("opens as every earlier version saved it: %s", (name) => {
    const saved = readFixture(name);
    const plan = planFromRow(rowOf(saved));
    const expected = MASTER_PROGRAM_TERMS.flatMap((term) =>
      saved.terms[term].map(({ id }: { id: string }) => id)
    );
    const shown = [
      ...(ids(plan)?.flat() ?? []),
      ...(plan?.gone.map(({ id }) => id) ?? []),
    ];
    expect(shown.sort()).toEqual([...new Set(expected)].sort());
    expect(plan?.savedOn).toBe("2025-10-01");
  });

  it("shows a name the student gave, but not the site's own", () => {
    const saved = readFixture("5-2026-12-25-with-offerings");
    expect(planFromRow(rowOf(saved, "Autumn abroad"))?.name).toBe(
      "Autumn abroad"
    );
    expect(planFromRow(rowOf(saved, "My Course Profile"))?.name).toBeNull();
    expect(planFromRow(rowOf(saved, "ord ".repeat(60)))?.name).toMatch(
      /^.{60,80}…$/
    );
  });

  it.each([
    null,
    7,
    "text",
    [],
    {},
    { terms: 4 },
    { terms: { 7: [null] } },
    { terms: { 7: [{ block: null, credits: 6, id: "TDDC17", period: 5 }] } },
    { terms: { 7: [{ credits: 6, id: "TDDC17", offerings: "x" }] } },
    {
      terms: { 7: [{ block: 3, credits: 6, id: "ZZZZ98", offerings: [null] }] },
    },
  ])("doesn't throw on %j", (data) => {
    expect(() => planFromRow(rowOf(data))).not.toThrow();
  });
});
