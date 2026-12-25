import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { Catalogue } from "@/types/course";
import {
  countCourses,
  isMust,
  layTerm,
  listPlanned,
  listTerm,
  restOfTime,
} from "./programme-page";

const { courses, programmes } = data as unknown as Catalogue;

const termOf = (programme: string, term: number) =>
  listPlanned(courses, programme).filter((course) => course.term === term);

describe("a programme's plan", () => {
  it("names every course of every programme, in every term it has it", () => {
    for (const { code } of programmes) {
      for (const term of [7, 8, 9]) {
        const planned = termOf(code, term);
        const { loose, rows } = listTerm(planned);
        const named = new Set(
          [
            ...loose,
            ...rows.flatMap(({ both, first, second }) => [
              ...both,
              ...first,
              ...second,
            ]),
          ].map(({ id }) => id)
        );
        const wanted = courses.filter(({ inProgrammes }) =>
          inProgrammes.some(
            (place) => place.code === code && place.term === term
          )
        );
        expect(named.size, `${code} ${term}`).toBe(wanted.length);
        expect(countCourses(planned)).toBe(wanted.length);
      }
    }
  });

  it("puts a course that changes block in both places, and says so", () => {
    const rows = layTerm(termOf("6CDDD", 8));
    const [here] = rows[3].first.filter(({ id }) => id === "TSBK07");
    expect(rows[0].second).toContain(here);
    expect(restOfTime(here, 1, 4)).toBe("then block 1 in period 2");
    expect(restOfTime(here, 2, 1)).toBe("after block 4 in period 1");
  });

  it("knows what everybody must take, and what a specialisation asks for", () => {
    const thesis = termOf("6CDDD", 9).find(({ id }) => id === "TDDD89");
    const graphics = termOf("6CDDD", 8).find(({ id }) => id === "TSBK07");
    expect(thesis && isMust(thesis)).toBe(true);
    expect(graphics && isMust(graphics)).toBe(false);
    expect(graphics && isMust(graphics, ["DSPE"])).toBe(true);
  });

  it("names a course that takes the whole day once", () => {
    const { rows } = listTerm(termOf("6MESD", 8));
    expect(rows).toHaveLength(1);
    expect(rows[0].block).toBeNull();
  });
});
