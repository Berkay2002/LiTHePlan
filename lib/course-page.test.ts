import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import removed from "@/data/removed-courses.json";
import type { Catalogue, RemovedCourse } from "@/types/course";
import {
  cutSlabs,
  doubtAbout,
  findExcluded,
  findNeighbours,
  groupProgrammes,
  joinAlike,
  leadOf,
  listWays,
  nameSpecialisations,
  noticeOf,
  readLines,
  sayName,
  splitText,
} from "./course-page";

const { courses, programmes } = data as unknown as Catalogue;
const get = (id: string) => {
  const course = courses.find((one) => one.id === id);
  if (!course) {
    throw new Error(`${id} is not in the catalogue`);
  }
  return course;
};

describe("cutSlabs", () => {
  it("halves the credits of a course that changes block", () => {
    expect(cutSlabs({ 1: [4], 2: [1] }, 6)).toEqual([
      { credits: 3, from: 4, period: 1, span: 1, to: 4 },
      { credits: 3, from: 1, period: 2, span: 1, to: 1 },
    ]);
  });

  it("makes one piece of the same block in both periods", () => {
    expect(cutSlabs({ 1: [2], 2: [2] }, 6)).toEqual([
      { credits: 6, from: 2, period: 1, span: 2, to: 2 },
    ]);
  });

  it("makes one piece of blocks on end, and two of blocks apart", () => {
    expect(cutSlabs({ 1: [2, 3, 4] }, 12)).toEqual([
      { credits: 12, from: 2, period: 1, span: 1, to: 4 },
    ]);
    expect(cutSlabs({ 2: [2, 4] }, 6).map((slab) => slab.credits)).toEqual([
      6,
      null,
    ]);
  });

  it("has nothing to draw without a block", () => {
    expect(cutSlabs({ 1: [], 2: [] }, 6)).toEqual([]);
  });

  it("gives every course of the catalogue its credits once per occasion", () => {
    for (const { credits, id, offerings } of courses) {
      for (const { continues, periods } of offerings) {
        const slabs = cutSlabs(periods, credits);
        const hasAllBlocks = Object.values(periods).every((b) => b.length > 0);
        if (hasAllBlocks && !continues) {
          const sum = slabs.reduce((s, slab) => s + (slab.credits ?? 0), 0);
          expect(sum, id).toBe(credits);
        }
      }
    }
  });
});

describe("listWays", () => {
  it("has one way per occasion, in the order of the year", () => {
    const ways = listWays(get("TEAE01"));
    expect(ways.map(({ term }) => term)).toEqual([7, 7, 8, 9, 9]);
    expect(ways[0].offering.periods).toEqual({ 1: [2] });
  });
});

describe("noticeOf", () => {
  it("leaves out the exclusions, which the page draws, and keeps the rest", () => {
    expect(noticeOf(get("TSBK38").specificInformation)).toBe("");
    expect(noticeOf(get("TNM067").specificInformation)).toBe("");
    expect(noticeOf(get("NBID59").specificInformation)).toBe(
      "The course is not available for exchange students"
    );
    for (const { excludes, id, specificInformation } of courses) {
      const words = noticeOf(specificInformation);
      expect(
        excludes.filter((code) => words.includes(code)),
        id
      ).toEqual([]);
    }
  });
});

describe("doubtAbout", () => {
  it("rests on notes that are still in the plans", () => {
    const words = (id: string) => JSON.stringify(get(id).planNotes);
    expect(words("TDEI74")).toContain("Från och med 2028 ges alltså inget VT");
    expect(words("TMMS21")).toContain(
      "HT24 och senare ligger kursen i termin 6"
    );
    expect(doubtAbout("TDEI74", 8)).not.toBeNull();
    expect(doubtAbout("TDEI74", 7)).toBeNull();
  });
});

describe("splitText", () => {
  it("cuts after a whole sentence and loses nothing", () => {
    for (const { content = "" } of courses) {
      const [start, rest] = splitText(content);
      const squeeze = (text: string) => text.replace(/\s/g, "");
      expect(squeeze(start + rest)).toBe(squeeze(content));
    }
  });
});

describe("leadOf", () => {
  it("never stops in the middle of a sentence, and never shows a list's mark", () => {
    for (const { content = "", id } of courses) {
      const lead = leadOf(content);
      expect(content.startsWith(lead), id).toBe(true);
      expect(lead, id).not.toMatch(/[\n•]/);
      if (lead && lead !== content) {
        expect(lead, id).toMatch(/[.!?]$/);
      }
    }
  });

  it("has nothing to say for a first line that isn't a sentence", () => {
    expect(leadOf(get("TDDD41").content ?? "")).toBe("");
    expect(leadOf(get("TNM067").content ?? "")).toBe("");
  });
});

describe("readLines", () => {
  it("puts the points of a list together, without their marks", () => {
    expect(readLines("Topics:\n• one\n- two\nAnd more.")).toEqual([
      "Topics:",
      ["one", "two"],
      "And more.",
    ]);
  });
});

describe("groupProgrammes", () => {
  it("says what the course is in general, and what it is in a specialisation", () => {
    const rows = groupProgrammes(get("TSBK07"), programmes);
    expect(rows.map(({ code }) => code)).toHaveLength(6);
    expect(rows.find(({ code }) => code === "6CDDD")?.parts).toEqual([
      { ecv: "C", specialisations: ["Computer Games Programming"] },
      { ecv: "E", specialisations: [] },
    ]);
  });

  it("has a row for every programme of every course", () => {
    for (const course of courses) {
      const codes = new Set(course.inProgrammes.map(({ code }) => code));
      expect(groupProgrammes(course, programmes), course.id).toHaveLength(
        codes.size
      );
    }
  });
});

describe("joinAlike", () => {
  it("joins programmes where the course is the same thing, and loses none", () => {
    const joined = joinAlike(groupProgrammes(get("TSBK07"), programmes));
    expect(
      joined.map(({ programmes: same }) => same.map(({ name }) => name))
    ).toContainEqual([
      "Computer Science and Engineering",
      "Computer Science and Software Engineering",
      "Information Technology",
    ]);
    for (const course of courses) {
      const rows = groupProgrammes(course, programmes);
      expect(
        joinAlike(rows)
          .flatMap(({ programmes: same }) => same.map(({ name }) => name))
          .sort(),
        course.id
      ).toEqual(rows.map(({ name }) => name).sort());
    }
  });

  it("says where in the plan a note stands", () => {
    const [row] = groupProgrammes(get("TBMI26"), programmes).filter(
      ({ code }) => code === "6CYYY"
    );
    expect(row.notes.map(({ where }) => where)).toEqual([
      "Data Science and Machine Intelligence, term 8",
    ]);
  });
});

describe("findExcluded", () => {
  it("finds an exclusion that only the other course's page states", () => {
    const oneSided = courses.flatMap((course) =>
      course.excludes
        .filter((id) => courses.some((other) => other.id === id))
        .filter((id) => !get(id).excludes.includes(course.id))
        .map((id) => [id, course.id])
    );
    expect(oneSided.length).toBeGreaterThan(0);
    for (const [id, by] of oneSided) {
      const found = findExcluded(get(id), courses, removed as RemovedCourse[]);
      expect(found.map((one) => one.id)).toContain(by);
    }
  });
});

describe("findNeighbours", () => {
  it("never puts two courses, or one that is excluded, in the same place", () => {
    for (const course of courses) {
      const excluded = new Set(
        findExcluded(course, courses, []).map(({ id }) => id)
      );
      const [offering] = course.offerings;
      const taken = new Set(
        ([1, 2] as const).flatMap((period) =>
          (offering.periods[period] ?? []).map((block) => `${period}-${block}`)
        )
      );
      for (const one of findNeighbours(course, offering, courses, excluded)) {
        expect(excluded.has(one.id)).toBe(false);
        for (
          let period: number = one.period;
          period < one.period + one.span;
          period++
        ) {
          const place = `${period}-${one.block}`;
          expect(taken.has(place), `${course.id} ${one.id}`).toBe(false);
          taken.add(place);
        }
      }
    }
  });
});

describe("nameSpecialisations", () => {
  const namesOf = (code: string) => {
    const programme = programmes.find((one) => one.code === code);
    return programme ? nameSpecialisations(programme) : [];
  };

  it("tells the two kinds apart where a student chooses one of each", () => {
    for (const code of ["6CIII", "6CTMA"]) {
      const said = namesOf(code).map(sayName);
      expect(new Set(said).size, code).toBe(said.length);
      expect(new Set(namesOf(code).map(({ kind }) => kind))).toEqual(
        new Set(["technical specialisation", "master profile"])
      );
    }
    expect(namesOf("6CIII").map(sayName)).toContain(
      "the master profile Computer Science and Engineering"
    );
  });

  it("says no kind where there is only one", () => {
    expect(namesOf("6CKTS").map(sayName)).toEqual([
      "Smart Cities",
      "Supply Chain Planning",
      "Traffic Analysis",
    ]);
  });
});
