import { describe, expect, it } from "vitest";
import type { Course } from "@/types/course";
import { getCourseBlocksForPeriod } from "./term-plan-schedule";

const createCourse = (overrides: Partial<Course>): Course => ({
  block: ["1"],
  campus: "Linköping",
  credits: 6,
  examination: ["TEN"],
  examinator: "Ada Lovelace",
  huvudomrade: "Computer Science",
  id: "TDDD00",
  level: "avancerad nivå",
  name: "Reliable Systems",
  orientations: ["AI"],
  pace: "100%",
  period: ["1"],
  programs: ["Civilingenjör i mjukvaruteknik"],
  studierektor: "Grace Hopper",
  term: ["7"],
  ...overrides,
});

describe("term plan schedule facts", () => {
  it("reads one block per period of a saved half-pace course", () => {
    const halfPace = createCourse({
      block: ["2", "3"],
      pace: "50%",
      period: ["1", "2"],
    });
    expect(getCourseBlocksForPeriod(halfPace, 1)).toEqual([2]);
    expect(getCourseBlocksForPeriod(halfPace, 2)).toEqual([3]);
  });

  it("gives a saved course without offerings no block in a period it isn't in", () => {
    expect(getCourseBlocksForPeriod(createCourse({}), 1)).toEqual([1]);
    expect(getCourseBlocksForPeriod(createCourse({}), 2)).toEqual([]);
  });
});
