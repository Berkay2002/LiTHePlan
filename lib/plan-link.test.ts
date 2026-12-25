import { describe, expect, it } from "vitest";
import catalogue from "@/data/courses.json";
import removed from "@/data/removed-courses.json";
import type { Course, Offering } from "@/types/course";
import {
  codesOf,
  emptyPlanCodes,
  encodePlan,
  readPlanLink,
  withOccasion,
} from "./plan-link";

const twice: Offering[] = [
  { campus: "Linköping", periods: { 2: [2] }, term: 7 },
  { campus: "Linköping", periods: { 1: [2] }, term: 7 },
  { campus: "Linköping", periods: { 2: [2] }, term: 8 },
];
const course = (id: string, offerings?: Offering[]) =>
  ({ id, offerings }) as Course;

describe("plan links", () => {
  it("knows the form of every course code there is", () => {
    const codes = [...catalogue.courses, ...removed].map((one) =>
      "id" in one ? one.id : one.code
    );
    for (const code of codes) {
      expect(readPlanLink(`7-${code}`)?.terms[7]).toEqual([{ id: code }]);
    }
  });

  it("round-trips a plan with its programme and skips empty terms", () => {
    const segment = encodePlan(
      { ...emptyPlanCodes(), 7: ["TDDE01", "TSBK07"], 9: ["TNM067"] },
      "6CDDD"
    );

    expect(segment).toBe("6CDDD_7-TDDE01-TSBK07_9-TNM067");
    expect(readPlanLink(segment)).toEqual({
      complete: true,
      programme: "6CDDD",
      terms: {
        7: [{ id: "TDDE01" }, { id: "TSBK07" }],
        8: [],
        9: [{ id: "TNM067" }],
      },
    });
  });

  it("stays short for a full plan of fifteen courses", () => {
    const five = (prefix: string) =>
      [1, 2, 3, 4, 5].map((number) => `${prefix}0${number}`);
    const segment = encodePlan(
      { 7: five("TDDE"), 8: five("TSBK"), 9: five("TNM0") },
      "6CDDD"
    );

    expect(segment.length).toBeLessThan(120);
  });

  it("carries which occasion of a course given twice in a term was chosen", () => {
    const chosen = withOccasion(course("TEAE01", twice), 7, 1);
    const codes = codesOf({ 7: [chosen], 8: [], 9: [] });

    expect(encodePlan(codes)).toBe("7-TEAE01.1");
    expect(readPlanLink("7-TEAE01.1")?.terms[7]).toEqual([
      { id: "TEAE01", startsIn: 1 },
    ]);
    expect(codesOf({ 7: [], 8: [course("TEAE01", twice)], 9: [] })[8]).toEqual([
      "TEAE01",
    ]);
  });

  it("leaves a course alone when it has no such occasion", () => {
    const plain = course("TDDE01");
    expect(withOccasion(plain, 7, 1)).toBe(plain);
    expect(withOccasion(course("TEAE01", twice), 9, 1).offerings).toBe(twice);
  });

  it.each([
    "7-tdde01-tsbk07",
    "7-TDDE01-TSBK07.",
    "7-TDDE01-TSBK07)",
  ])("reads %j as whole", (segment) => {
    expect(readPlanLink(segment)).toMatchObject({
      complete: true,
      terms: { 7: [{ id: "TDDE01" }, { id: "TSBK07" }] },
    });
  });

  it.each([
    "7-TDDE01-TS",
    "7-TDDE01_8-TSBK0",
    "7-TDDE01_6-TSBK07",
    "7-TDDE01_8-TDDE01",
    "7-TDDE01-<SCRIPT>ALERT(1)</SCRIPT>",
    `7-TDDE01${"-TSBK07".repeat(400)}`,
  ])("keeps what it can of a damaged link (%#)", (segment) => {
    const plan = readPlanLink(segment);
    expect(plan?.complete).toBe(false);
    expect(plan?.terms[7][0]).toEqual({ id: "TDDE01" });
  });

  it.each([
    "",
    "abc",
    "7",
    "6CDDD",
    "6-TDDE01",
    "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    "7-<script>",
    "7-TDDE0",
    "7-XXXX_8-foo",
  ])("finds no plan in %j", (segment) => {
    expect(readPlanLink(segment)).toBeNull();
  });
});
