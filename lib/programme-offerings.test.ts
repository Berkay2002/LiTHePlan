import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { CatalogueCourse } from "@/types/course";
import { offeringsFor } from "./programme-offerings";

const courses = data.courses as unknown as CatalogueCourse[];
const terms = (id: string, programme: string | null) => {
  const course = courses.find((one) => one.id === id);
  if (!course) {
    throw new Error(`${id} is not in the catalogue`);
  }
  return [...new Set(offeringsFor(course, programme).map(({ term }) => term))];
};

describe("offeringsFor", () => {
  it("shows a term that only master's students have to them alone", () => {
    expect(terms("TDTS08", "6CDDD")).toEqual([7]);
    expect(terms("TDTS08", "6CMED")).toEqual([7]);
    expect(terms("TDTS08", "6MICS")).toContain(9);
  });

  it("takes a student without a programme for an engineer, except in a master's course", () => {
    expect(terms("TDTS08", null)).toEqual([7]);
    const only = (kind: string, { inProgrammes }: CatalogueCourse) =>
      inProgrammes.every(
        ({ code }) => code.startsWith("6M") === (kind === "M")
      );
    for (const course of courses) {
      const all = [...new Set(course.offerings.map(({ term }) => term))];
      if (only("M", course) || only("C", course)) {
        expect(terms(course.id, null)).toEqual(all);
      }
    }
  });

  it("never leaves a course without a time, and never invents a term", () => {
    for (const course of courses) {
      for (const { code } of data.programmes) {
        const given = offeringsFor(course, code);
        const own = course.inProgrammes.filter((row) => row.code === code);
        expect(given.length).toBeGreaterThan(0);
        for (const { term } of own) {
          expect(given.some((one) => one.term === term)).toBe(true);
        }
      }
    }
  });
});
