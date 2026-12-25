import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Catalogue, ListedCourse } from "@/types/course";
import { countFor, createCounter } from "./course-beside";
import { EMPTY_QUERY, findCourses, forProgramme } from "./course-query";

const { courses, programmes } = data as unknown as Catalogue;
const listed = courses as ListedCourse[];
const codes = programmes.map(({ code }) => code);

describe("createCounter", () => {
  const count = createCounter(listed, codes);

  it("says as many as the planner lists, for every place and programme", () => {
    for (const programme of [null, ...codes]) {
      // As plan-provider.tsx makes the planner's list
      const list = listed.map((course) => forProgramme(course, programme));
      for (const term of [7, 8, 9] as const) {
        for (const period of STUDY_PERIODS) {
          for (const block of STUDY_BLOCKS) {
            const query = { ...EMPTY_QUERY, block, period, term };
            expect(countFor(count(query), programme)).toBe(
              findCourses(list, query).length
            );
          }
        }
      }
    }
  });

  it("leaves out the course that is named already", () => {
    const query = { ...EMPTY_QUERY, block: 1, period: 1, term: 7 } as const;
    const [{ id }] = findCourses(listed, query);
    expect(count(query, id).anyone).toBe(count(query).anyone - 1);
  });
});
