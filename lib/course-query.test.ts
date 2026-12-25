import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { ListedCourse } from "@/types/course";
import {
  EMPTY_QUERY,
  findCourses,
  readQuery,
  writeQuery,
} from "./course-query";

const courses = data.courses as unknown as ListedCourse[];
const find = (query: Partial<typeof EMPTY_QUERY>) =>
  findCourses(courses, { ...EMPTY_QUERY, ...query });

describe("findCourses", () => {
  it("matches period and block on the same offering", () => {
    // TSBK07 has block 4 in period 1 and block 1 in period 2.
    const inBlock = (period: 1 | 2, block: number) =>
      find({ block, period, term: 8 }).some(({ id }) => id === "TSBK07");

    expect(inBlock(1, 4)).toBe(true);
    expect(inBlock(2, 1)).toBe(true);
    expect(inBlock(2, 4)).toBe(false);
  });

  it("lists only what the programme has in that term", () => {
    const found = find({ programme: "6CMJU", term: 9 });

    expect(found.length).toBeGreaterThan(20);
    expect(
      found.every((course) =>
        course.inProgrammes.some(
          ({ code, term }) => code === "6CMJU" && term === 9
        )
      )
    ).toBe(true);
  });

  it("finds codes first, then names, in Swedish too and without accents", () => {
    expect(find({ text: "tsbk0" })[0]?.id).toMatch(/^TSBK0/);
    expect(find({ text: "machine learning" })[0]?.name).toMatch(/^Machine/);
    expect(find({ text: "datorgrafik" }).map(({ id }) => id)).toContain(
      "TSBK07"
    );
  });
});

describe("the query in the address", () => {
  it("survives a round trip and ignores nonsense", () => {
    const query = {
      ...EMPTY_QUERY,
      block: 2,
      examsWithout: ["TEN"],
      level: "avancerad nivå" as const,
      period: 1 as const,
      programme: "6CMJU",
      term: 8 as const,
      text: "graph",
    };

    expect(readQuery(writeQuery(query))).toEqual(query);
    expect(readQuery(new URLSearchParams("term=12&block=x&level=q"))).toEqual(
      EMPTY_QUERY
    );
  });
});
