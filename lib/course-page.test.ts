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
  joinLines,
  leadOf,
  listWays,
  nameSpecialisations,
  noticeOf,
  putOwnFirst,
  readLines,
  sayName,
  sayRank,
  splitNamed,
  splitText,
  sumUpProgrammes,
  teachingInWords,
  timesInWords,
} from "./course-page";

const { courses, programmes } = data as unknown as Catalogue;
const get = (id: string) => {
  const course = courses.find((one) => one.id === id);
  if (!course) {
    throw new Error(`${id} is not in the catalogue`);
  }
  return course;
};

describe("sayName", () => {
  it("says what External and Internal are", () => {
    const kinds = programmes.filter(({ code }) => code === "6MPRO");
    expect(
      kinds.flatMap((one) => nameSpecialisations(one).map(sayName))
    ).toEqual(["the profile External", "the profile Internal"]);
  });
});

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

describe("joinLines", () => {
  it("joins a sentence that was typed on two lines, and leaves lists and addresses", () => {
    expect(joinLines("Location and scale\nfamilies. More.")).toBe(
      "Location and scale families. More."
    );
    for (const text of [
      "Optimization:\nnetwork models.",
      "Property Law\na) Contracts.",
      "Read more\nhttps://liu.se/page.",
      "the commons\nvarious instruments",
      "One.\nTwo.",
    ]) {
      expect(joinLines(text)).toBe(text);
    }
    expect(joinLines(get("TAMS29").content ?? "")).not.toContain("\n");
    expect(joinLines(get("TDDD41").content ?? "")).toContain(
      "rules,\nClustering:"
    );
    expect(readLines(get("TMHL24").content ?? "")).toHaveLength(1);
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

describe("sayRank", () => {
  it("says more or less only when it holds for over half of them", () => {
    expect(sayRank({ fewer: 182, more: 167, others: 445 }, 160)).toBe(
      "About as much scheduled as in most courses with 160 hours: 182 have less, 167 have more."
    );
    expect(sayRank({ fewer: 300, more: 100, others: 445 }, 160)).toMatch(
      /^More scheduled than in 300 of the 445/
    );
    expect(sayRank({ fewer: 20, more: 30, others: 50 }, 213)).toMatch(
      /^Less scheduled than in 30 of the 50/
    );
  });
});

describe("timesInWords", () => {
  const say = (id: string, term: 7 | 8 | 9) =>
    timesInWords(get(id), term, (other) => `term ${other}`);

  it("has both times of a course given twice in a term", () => {
    expect(say("TEAE01", 7)).toBe("period 1 or period 2, block 2");
    expect(say("NBID86", 8)).toBe("period 1 or period 2, no set block");
    expect(say("TSBK38", 8)).toBe(
      "period 1, block 4 in Norrköping, or period 2, block 4 in Linköping"
    );
  });

  it("says that a course goes on, and nothing more of an ordinary one", () => {
    expect(say("NBID72", 8)).toBe(
      "period 2, no set block, goes on into term 9"
    );
    expect(say("TSBK07", 8)).toBe("period 1, block 4, then period 2, block 1");
  });
});

describe("what the source leaves out", () => {
  it("is said about the language", () => {
    expect(teachingInWords(get("TEIN02"))).toMatch(/, language not stated$/);
  });
});

describe("putOwnFirst", () => {
  it("counts every programme once, named or in “more”, for every course and choice", () => {
    for (const course of courses) {
      const rows = joinAlike(groupProgrammes(course, programmes)).map(
        (row) => ({
          codes: row.programmes.map(({ code }) => code),
        })
      );
      const all = new Set(course.inProgrammes.map(({ code }) => code));
      for (const { code } of programmes) {
        const { more, others, own } = putOwnFirst(rows, code);
        const opened = others.flatMap(({ codes }) => codes);
        expect(more).toBe(opened.length);
        expect(new Set([...(own?.codes ?? []), ...opened])).toEqual(all);
        expect((own?.codes.length ?? 0) + more).toBe(all.size);
      }
    }
  });
});

describe("a list typed as text", () => {
  it("leaves no point sign in any text of any course", () => {
    for (const { content, entryRequirements, prerequisites } of courses) {
      for (const text of [content, entryRequirements, prerequisites]) {
        expect(
          readLines(text ?? "")
            .flat()
            .filter((line) => line.includes("•"))
        ).toEqual([]);
      }
    }
    // Two points in the middle of a line
    expect(readLines("Know this • one • two")).toEqual([
      "Know this",
      ["one", "two"],
    ]);
  });
});

describe("sumUpProgrammes", () => {
  it("says the choice from a group in one reading", () => {
    expect(sumUpProgrammes(groupProgrammes(get("TDDE01"), programmes))).toBe(
      "Compulsory in a specialisation in 4 programmes, in 2 you choose it from a group, elective in 2"
    );
  });
});

describe("the courses a text names", () => {
  const course = { id: "TDDE01", name: "Machine Learning" };
  const linked = (text: string) =>
    splitNamed(text, [course]).flatMap(({ id, words }) => (id ? words : []));

  it("links the course and not the skill, once", () => {
    expect(
      linked(
        "A first course in machine learning, e.g., Machine Learning, to train a machine learning model"
      )
    ).toEqual(["Machine Learning"]);
    expect(linked("machine learning (such as TDDE01)")).toEqual(["TDDE01"]);
    expect(linked("Knowledge of machine learning")).toEqual([
      "machine learning",
    ]);
  });
});
