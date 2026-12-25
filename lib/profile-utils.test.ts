import { describe, expect, it } from "vitest";
import type { Course } from "@/types/course";
import { createEmptyProfile } from "@/types/profile";
import { formatSchedule } from "./course-utils";
import {
  addCourseToProfile,
  moveCourseInProfile,
  placeInTerm,
} from "./profile-utils";
import { getCourseBlocksForPeriod } from "./term-plan-schedule";

const course: Course = {
  block: ["4", "1"],
  campus: "Linköping",
  credits: 6,
  examination: ["TEN"],
  id: "TDDD00",
  level: "avancerad nivå",
  name: "Reliable Systems",
  offerings: [
    { campus: "Linköping", periods: { 1: [1], 2: [2, 4] }, term: 7 },
    { campus: "Norrköping", periods: { 2: [3] }, term: 9 },
  ],
  pace: "50%",
  period: ["1", "2"],
  programs: ["Civilingenjör i mjukvaruteknik"],
  term: ["7", "9"],
};

describe("placing a course in a term", () => {
  it("takes that term's own period, modules, pace and campus", () => {
    expect(placeInTerm(course, 7)).toMatchObject({
      block: ["1", "2/4"],
      campus: "Linköping",
      pace: "50%",
      period: ["1", "2"],
    });
    expect(placeInTerm(course, 9)).toMatchObject({
      block: ["3"],
      campus: "Norrköping",
      pace: "100%",
      period: ["2"],
    });
  });

  it("fills both modules when a period has two", () => {
    const placed = placeInTerm(course, 7);
    expect(getCourseBlocksForPeriod(placed, 1)).toEqual([1]);
    expect(getCourseBlocksForPeriod(placed, 2)).toEqual([2, 4]);
  });

  it("changes the schedule when the course moves, and refuses a term it isn't given in", () => {
    const plan = addCourseToProfile(createEmptyProfile(), course, 7);
    const moved = moveCourseInProfile(plan, "TDDD00", 7, 9);
    expect(moved.terms[9]).toMatchObject([{ block: ["3"], period: ["2"] }]);
    expect(() => moveCourseInProfile(plan, "TDDD00", 7, 8)).toThrow(
      "not given in term 8"
    );
  });

  it("leaves a course from an old saved plan as it was", () => {
    const { offerings: _offerings, ...old } = course;
    expect(placeInTerm(old, 9)).toMatchObject({
      block: ["4", "1"],
      pace: "50%",
      period: ["1", "2"],
    });
  });

  it("writes the schedule per term only when the terms differ", () => {
    expect(formatSchedule(course)).toBe("T7: P1 B1 + P2 B2/4 / T9: P2 B3");
    const [first] = course.offerings ?? [];
    expect(
      formatSchedule({ ...course, offerings: [first, { ...first, term: 9 }] })
    ).toBe("P1 B1 + P2 B2/4");
    expect(formatSchedule({ ...course, offerings: undefined })).toBe(
      "P1, 2 • B4, 1"
    );
  });
});
