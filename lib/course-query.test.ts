import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { ListedCourse, Programme } from "@/types/course";
import {
  EMPTY_QUERY,
  findCourses,
  forgive,
  forProgramme,
  isTooShort,
  readQuery,
  readSort,
  sortCourses,
  writeQuery,
} from "./course-query";
import { describePart } from "./course-words";
import { PLANNER_PARAMS } from "./planner-address";
import { isFor, listPlanned } from "./programme-page";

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

describe("the text of a search", () => {
  const ids = (text: string) => find({ text }).map(({ id }) => id);

  it("reads a code however it is typed", () => {
    for (const text of ["TSBK07", "tsbk 07", "TSBK-07", " tsbk07 ", "TSBKO7"]) {
      expect(ids(text)[0], text).toBe("TSBK07");
    }
  });

  it("knows a course by its initials, in both languages", () => {
    expect(ids("AI")[0]).toBe("TDDC17");
    expect(ids("ml")).toContain("TDDE01");
  });

  it("puts whole words before letters in the middle of one", () => {
    const names = find({ text: "logic" }).map(({ name }) => name);
    const inWord = names.findIndex((name) => /\Blogic/i.test(name));
    const asWord = names.findIndex((name) => /\blogic/i.test(name));
    expect(asWord).toBeLessThan(inWord);
  });

  it("finds Swedish names with and without their letters", () => {
    const words = ["överföring", "overforing", "ÖVERFÖRING"].map((text) =>
      ids(text).join()
    );
    expect(words[0]).not.toBe("");
    expect(new Set(words).size).toBe(1);
  });

  it("copes with signs and nonsense", () => {
    expect(ids("c++")).toContain("TDDD38");
    expect(ids("zzzz")).toEqual([]);
  });

  it("asks for two letters: one is in nearly every course, a sign in none", () => {
    for (const text of ["å", "a", "(", " - ", "7"]) {
      expect(isTooShort(text), text).toBe(true);
      expect(ids(text), text).toHaveLength(courses.length);
    }
    for (const text of ["", "  ", "AI", "c#", "å ä"]) {
      expect(isTooShort(text), text).toBe(false);
    }
  });
});

describe("a wrong letter", () => {
  const byId = new Map(courses.map((course) => [course.id, course]));

  it("is forgiven in a long word: missing, extra, another or in the wrong order", () => {
    const meant: [string, string][] = [
      ["machne learning", "machine learning"],
      ["Machine Lerning", "machine learning"],
      ["machhine learning", "machine learning"],
      ["mashine learning", "machine learning"],
      ["mahcine learning", "machine learning"],
      ["machne learnin", "machine learnin"],
      ["Datorgraffik", "datorgrafik"],
      ["reglertekink", "reglerteknik"],
      ["logistisc", "logistics"],
    ];
    for (const [typed, word] of meant) {
      expect(find({ text: typed }), typed).toEqual([]);
      const text = forgive(byId, typed);
      expect(text, typed).toBe(word);
      expect(find({ text: text ?? "" }).length, typed).toBeGreaterThan(0);
    }
  });

  it("changes nothing that some course has, no code, no short word and no nonsense", () => {
    for (const text of [
      "machine learning",
      "datorgrafik",
      "TDDE99",
      "TDDC1",
      "logc",
      "zzzzzzz",
      "machne zzzzzzz",
      "",
      "å",
    ]) {
      expect(forgive(byId, text), text).toBeNull();
    }
  });
});

describe("order and filters", () => {
  it("starts with what the whole programme must take, then what most specialisations hold", () => {
    const first = find({ programme: "6CDDD" }).slice(0, 4);
    expect(first.map(({ id }) => id)).toEqual([
      "TDDD89",
      "TSIT02",
      "TDDC17",
      "TDDE01",
    ]);
  });

  it("finds a course that can be read in English under both languages", () => {
    const both = courses.find(({ language }) => language === "Swedish/English");
    for (const language of ["English", "Swedish"] as const) {
      expect(find({ language })).toContain(both);
    }
    expect(find({ language: "English" }).length).toBeLessThan(courses.length);
  });
});

describe("a specialisation", () => {
  const programmes = data.programmes as unknown as Programme[];
  const all = programmes.flatMap((programme) =>
    programme.specialisations.map(({ code }) => ({ programme, spec: code }))
  );

  it("holds the same courses here as on the programme's page, in every term", () => {
    expect(all.length).toBeGreaterThan(80);
    for (const { programme, spec } of all) {
      const page = listPlanned(courses, programme.code).filter((course) =>
        isFor(course, [spec])
      );
      for (const term of [null, 7, 8, 9] as const) {
        const here = find({
          programme: programme.code,
          specialisation: spec,
          term,
        }).map(({ id }) => id);
        const there = page.filter((course) => !term || course.term === term);
        expect(here.sort(), `${programme.code} ${spec} ${term}`).toEqual(
          [...new Set(there.map(({ id }) => id))].sort()
        );
      }
    }
  });

  it("puts what its rows call compulsory before all else", () => {
    for (const { programme, spec } of all) {
      const isMust = find({
        programme: programme.code,
        specialisation: spec,
      }).map((course) =>
        describePart(course, programme, spec).includes("Compulsory")
      );
      expect(isMust, `${programme.code} ${spec}`).toEqual(
        [...isMust].sort((a, b) => Number(b) - Number(a))
      );
    }
  });
});

describe("a course for one programme", () => {
  it("has only the terms that programme gives it in, everywhere", () => {
    const course = courses.find(({ id }) => id === "TDTS08") as ListedCourse;
    expect(forProgramme(course, "6CDDD").term).toEqual(["7"]);
    expect(forProgramme(course, null).term).toEqual(["7"]);
    for (const { code } of data.programmes) {
      for (const one of courses.map((item) => forProgramme(item, code))) {
        expect(one.term.length).toBeGreaterThan(0);
        expect(new Set(one.offerings.map(({ term }) => `${term}`))).toEqual(
          new Set(one.term)
        );
      }
    }
  });
});

describe("the query in the address", () => {
  it("survives a round trip and ignores nonsense", () => {
    const query = {
      ...EMPTY_QUERY,
      block: 2,
      examsWithout: ["TEN"],
      language: "English" as const,
      level: "avancerad nivå" as const,
      period: 1 as const,
      programme: "6CMJU",
      term: 8 as const,
      text: "graph",
    };

    expect(readQuery(writeQuery(query))).toEqual(query);
    // An old address with any of them has to lead to where the planner is now
    expect(PLANNER_PARAMS).toEqual(
      expect.arrayContaining([...writeQuery(query).keys()])
    );
    expect(readQuery(new URLSearchParams("term=12&block=x&level=q"))).toEqual(
      EMPTY_QUERY
    );
  });
});

describe("the student's own order", () => {
  it("sorts by name, code and time, and leaves the found order alone", () => {
    const some = findCourses(courses, { ...EMPTY_QUERY, programme: "6CDDD" });
    expect(sortCourses(some, null, null)).toBe(some);
    expect(sortCourses(some, "code", null).map(({ id }) => id)).toEqual(
      some.map(({ id }) => id).sort()
    );
    const [first] = sortCourses(some, "time", 8);
    const [place] = first.offerings.filter(({ term }) => term === 8);
    expect(place?.periods[1]).toContain(1);
    expect(readSort("time")).toBe("time");
    expect(readSort("nonsense")).toBeNull();
  });

  it("puts the fewest scheduled hours first, and those with nothing planned yet last", () => {
    const hours = sortCourses(courses, "hours", null).map(
      (course) => course.hours?.scheduled || null
    );
    const known = hours.filter((value) => value !== null);
    expect(hours.slice(0, known.length)).toEqual(
      [...known].sort((a, b) => a - b)
    );
    expect(known.length).toBeLessThan(hours.length);
  });
});
