import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Catalogue, RemovedCourse } from "@/types/course";
import { findProblems } from "./check";
import { toExamination } from "./examination";
import { toOfferings } from "./offerings";
import { parseCourse } from "./parse-course";
import { notesOf, parseProgramme } from "./parse-programme";
import { readRestrictions } from "./restrictions";

// Real pages, cut down. The expected values were read off the pages by hand, not copied from the parser.
const page = (name: string) =>
  readFileSync(path.join(import.meta.dirname, "fixtures", name), "utf8");

describe("a programme plan (6CDDD, HT 2024, seven of its courses)", () => {
  const plan = parseProgramme(page("6CDDD.en.html"));
  const find = (code: string, term: number, specialisation: string | null) =>
    plan.rows.filter(
      (row) =>
        row.code === code &&
        row.term === term &&
        row.specialisation === specialisation
    );

  it("knows which plan it is", () => {
    expect(plan).toMatchObject({
      admission: "HT 2024",
      campus: "Linköping",
      code: "6CDDD",
      name: "Computer Science and Engineering",
      terms: { 7: "Autumn 2027", 8: "Spring 2028", 9: "Autumn 2028" },
    });
    expect(plan.rows).toHaveLength(25);
  });

  it("reads a course through both periods, with another module in each", () => {
    expect(find("TSBK07", 8, null)).toMatchObject([
      {
        blocks: [4],
        credits: 6,
        ecv: "E",
        level: "A1N",
        period: 1,
        split: true,
      },
      {
        blocks: [1],
        credits: 6,
        ecv: "E",
        level: "A1N",
        period: 2,
        split: true,
      },
    ]);
  });

  it("reads two modules in one period, and a course without a module", () => {
    expect(find("TBMI04", 7, null)).toMatchObject([
      { blocks: [2, 4], level: "G2F", period: 2, split: false },
    ]);
    expect(find("TINT01", 7, null)).toMatchObject([
      { blocks: [], credits: 2, level: "G1N", period: 1, split: false },
    ]);
  });

  it("sees that a struck-through course is not given", () => {
    expect(find("TATA54", 8, null).map((row) => row.cancelled)).toEqual([
      true,
      true,
    ]);
    expect(find("TATA64", 8, null).map((row) => row.cancelled)).toEqual([
      false,
      false,
    ]);
  });

  it("keeps a specialisation's own rows and notes", () => {
    const secure = plan.specialisations.find(
      ({ name }) => name === "Secure Systems"
    );
    expect(find("TDDE21", 9, secure?.code ?? "")).toMatchObject([
      {
        ecv: "C/E",
        notes: [
          "One of TDDE63 or TDDE21 must be completed in the Secure Systems profile",
        ],
        period: 1,
      },
      { ecv: "C/E", period: 2 },
    ]);
  });
});

describe("a master's plan (6METO, HT 2027, two of its courses and the thesis)", () => {
  const plan = parseProgramme(page("6METO.en.html"));
  const rows = (code: string) =>
    plan.rows
      .filter((row) => row.code === code)
      .map((row) => ({
        ...row,
        campus: "Distans",
        programme: plan.code,
        term: row.term as 7 | 8 | 9,
      }));

  it("puts terms 1, 2, 3 where the same calendar terms are: 7, 8, 9", () => {
    expect(plan).toMatchObject({
      admission: "HT 2027",
      name: "Master's Programme in Applied Ethology and Animal Biology",
      terms: { 7: "Autumn 2027", 8: "Spring 2028", 9: "Autumn 2028" },
    });
    expect(rows("NBID60")).toMatchObject([{ term: 8, period: 1 }]);
  });

  it("reads a course over the turn of two terms as one", () => {
    expect(toOfferings(rows("NBID72"))).toEqual([
      {
        campus: "Distans",
        continues: { periods: { 1: [] }, term: 9 },
        periods: { 2: [] },
        term: 8,
      },
    ]);
  });

  it("stops when half of such a course is missing", () => {
    expect(() => toOfferings(rows("NBID72").slice(0, 1))).toThrow("NBID72");
  });
});

describe("a course page", () => {
  it("reads TAMS32 in English", () => {
    const course = parseCourse(page("TAMS32.en.html"));
    expect(course).toMatchObject({
      code: "TAMS32",
      credits: 6,
      director: "Roghayeh Hajizadeh",
      disused: "",
      edition: "HT 2027",
      examiner: "Torkel Erhardsson",
      level: "A1N",
      mainFields: [
        "Mathematics",
        "Applied Mathematics",
        "Electrical Engineering",
      ],
      modules: [
        {
          code: "TEN1",
          credits: 6,
          grading: "U, 3, 4, 5",
          name: "Written Examination",
        },
      ],
      name: "Stochastic Processes",
      prerequisites:
        "Basic courses in probability. Linear algebra and multivariate analysis. Transform theory is helpful, but not required.",
    });
    expect(course.offered).toHaveLength(9);
    expect(course.offered[1]).toEqual({
      block: "1",
      campus: "Linköping, Valla",
      ecv: "C",
      language: "Swedish/English",
      period: "1",
      plan: "/program/6cyyy/5741",
      programme: "6CYYY",
      term: "7 (Autumn 2027)",
      title:
        "Applied Physics and Electrical Engineering, Master of Science in Engineering (Engineering Mathematics)",
    });
    expect(readRestrictions(course)).toEqual({
      coordinatedWith: [],
      excludes: [],
      unknown: [],
    });
  });

  it("reads TDDE10 in Swedish, with its exclusions and three modules", () => {
    const course = parseCourse(page("TDDE10.sv.html"));
    expect(course).toMatchObject({
      code: "TDDE10",
      credits: 6,
      edition: "VT 2027",
      level: "G2F",
      mainFields: ["Datateknik"],
      modules: [
        { code: "PRA1", credits: 2, grading: "U, G" },
        { code: "LAB1", credits: 3, grading: "U, G" },
        { code: "DAT1", credits: 1, grading: "U, 3, 4, 5" },
      ],
      prerequisites: "Grundkurs i programmering",
    });
    expect(readRestrictions(course).excludes).toEqual([
      "TDDE11",
      "TDDC30",
      "TDDB32",
      "TDDB58",
    ]);
    expect(toExamination(course.modules)).toEqual(["LAB", "PROJ", "TEN"]);
  });

  it("reads TSBK38 in Swedish, given in two cities and without course content", () => {
    const course = parseCourse(page("TSBK38.sv.html"));
    expect(course).toMatchObject({
      code: "TSBK38",
      content: "",
      credits: 6,
      director: "Lasse Alfredsson",
      edition: "VT 2027",
      examiner: "Harald Nautsch",
      level: "A1N",
      mainFields: ["Elektroteknik", "Medieteknik"],
      modules: [
        { code: "TEN1", credits: 4, grading: "U, 3, 4, 5" },
        { code: "LAB1", credits: 2, grading: "U, G" },
      ],
      name: "Bild- och ljudkompression",
    });
    expect(course.offered).toHaveLength(19);
    const given = (programme: string) =>
      course.offered
        .filter((row) => row.programme === programme)
        .map((row) => [row.period, row.block, row.campus].join(" | "));
    expect(given("6CDDD")).toEqual(
      new Array(2).fill("2 | 4 | Linköping, Valla")
    );
    expect(given("6CMEN")).toEqual(new Array(3).fill("1 | 4 | Norrköping"));
    expect(readRestrictions(course).excludes).toEqual(["TSBK02", "TSBK35"]);
  });
});

describe("what the proof of December 2026 found missing", () => {
  it("prefers the Swedish note where the English one is missing or wrong", () => {
    expect(notesOf([], ["Kursen ges i Linköping."])).toEqual([
      "Kursen ges i Linköping.",
    ]);
    expect(
      notesOf(["TMAI01 is mandatory."], ["TMAI02 är obligatorisk."])
    ).toEqual(["TMAI02 är obligatorisk."]);
    expect(
      notesOf(
        ["The course is optional together with TDDE01"],
        ["Kursen är alternativobligatorisk tillsammans med TDDE01"]
      )
    ).toEqual(["Kursen är alternativobligatorisk tillsammans med TDDE01"]);
    expect(
      notesOf(
        ["One of the courses NBID83 or NBID86 should be chosen."],
        ["En av kurserna NBID83 och NBID86 ska väljas."]
      )
    ).toEqual(["En av kurserna NBID83 och NBID86 ska väljas."]);
    expect(notesOf(["Take TDDE01."], ["Läs TDDE01."])).toEqual([
      "Take TDDE01.",
    ]);
    expect(notesOf(["Given in Swedish."], [])).toEqual(["Given in Swedish."]);
  });

  it("sees that a course is closed, in either kind of box", () => {
    const html = page("TSBK38.sv.html");
    const box = (kind: string) =>
      html.replace(
        /(id="overview"[^>]*>)/,
        `$1<div class="overview-${kind}">Kursen är nedlagd.</div>`
      );
    for (const kind of ["disused-message", "disused-message-inactive"]) {
      expect(parseCourse(box(kind)).disused).toBe("Kursen är nedlagd.");
    }
  });

  it("counts an oral exam", () => {
    const oral = { code: "MUN1", credits: 6, grading: "U, G", name: "Oral" };
    expect(toExamination([oral])).toEqual(["MUN"]);
  });

  it("counts an assignment as a written exam only when the university calls it one", () => {
    const read = (name: string) =>
      toExamination([{ code: "UPG1", credits: 3, grading: "U, G", name }]);
    expect(read("Written examination during the course")).toEqual(["TEN"]);
    expect(read("Oral and written examination")).toEqual(["TEN"]);
    expect(read("Oral examination")).toEqual(["MUN"]);
    for (const name of [
      "At-home examination",
      "Hand-in examination",
      "Individual examination",
      "Written assignments",
      "Optional written examination",
    ]) {
      expect(read(name)).not.toContain("TEN");
    }
  });

  it("holds the found courses right in the file itself", () => {
    const { courses, programmes }: Catalogue = JSON.parse(
      readFileSync("data/courses.json", "utf8")
    );
    const course = (id: string) => courses.find((one) => one.id === id);
    for (const id of ["TFTB46", "TEIM10", "TEAE18", "TEIE42", "TNK114"]) {
      expect(course(id)?.examination).toContain("TEN");
    }
    expect(course("TFKE76")?.entryRequirements).toContain(
      "verified before the course starts"
    );
    expect(course("TNKA10")?.entryRequirements).toBeUndefined();
    expect(course("NBID72")?.excludes).toEqual(["NBID86"]);
    expect(
      course("TGTU94")?.offerings.map(({ campus, term }) => [term, campus])
    ).toEqual([
      [7, "Norrköping"],
      [8, "Linköping"],
    ]);
    expect(
      programmes
        .find(({ code }) => code === "6CTMA")
        ?.specialisations.find(({ code }) => code === "TMSO")?.name
    ).toBe("Master Profile in Mathematical Statistics and Optimization");
  });
});

it("lists as removed only courses that are gone, and replacements that exist", () => {
  const read = (file: string) =>
    JSON.parse(readFileSync(`data/${file}`, "utf8"));
  const codes = (read("courses.json") as Catalogue).courses.map(({ id }) => id);
  const removed: RemovedCourse[] = read("removed-courses.json");
  expect(removed.filter(({ code }) => codes.includes(code))).toEqual([]);
  expect(
    removed.filter(
      ({ replacedBy }) => replacedBy && !codes.includes(replacedBy)
    )
  ).toEqual([]);
});

describe("the wordings of an exclusion", () => {
  const read = (sentence: string) =>
    readRestrictions({
      code: "TDDD14",
      sections: { "Specific information": sentence },
    });

  it.each([
    "This course cannot be included in the same degree as the courses TAMS75, TAMS33 or TAMS38.",
    "May not be included in the same degree as TAMS75, TAMS33 or TAMS38.",
    "Can not be included in degree together with: TAMS75, TAMS33, TAMS38.",
    "The course is not allowed in the diploma together with TAMS75, TAMS33, TAMS38.",
    "Får ej ingå i examen samtidigt som TAMS75, TAMS33 or TAMS38.",
    "Denna kurs får ej ingå i samma examen som TAMS75, TAMS33, TAMS38.",
    "Kursen får ej ingår i examen tillsammans med TAMS75, TAMS33, TAMS38",
    "Kursen kan ej ingå i examen tillsammans med TDDD14, TAMS75, TAMS33 ellerTAMS38",
    "Få ej ingå i examen tillsammans med TAMS75, TAMS33 eller TAMS38.",
    "Kan inte ingå i examen samtidigt som TAMS75, TAMS33 eller TAMS38.",
    "The course can no be included in degree together with TAMS75, TAMS33, TAMS38.",
  ])("%s", (sentence) => {
    expect(read(sentence)).toMatchObject({
      excludes: ["TAMS75", "TAMS33", "TAMS38"],
      unknown: [],
    });
  });

  it("reads the one that names the other course first", () => {
    expect(
      read(
        "The course overlaps with TSBB36 Multidimensional Signal and Image Analysis, and the two may not be part of the same degree."
      ).excludes
    ).toEqual(["TSBB36"]);
  });

  it("tells a coordinated pair and a replacement from an exclusion", () => {
    expect(
      read(
        "Denna kurs och TATA66 Fourier- och waveletanalys samordnas och kan läsas samtidigt trots att de ligger i samma block."
      )
    ).toEqual({ coordinatedWith: ["TATA66"], excludes: [], unknown: [] });
    expect(read("ersätter TBMT02")).toEqual({
      coordinatedWith: [],
      excludes: [],
      unknown: [],
    });
  });

  it("reads the two internships, which the pages don't name", () => {
    const sentence =
      "Please note that only one internship course can be included in the degree.";
    expect(
      readRestrictions({
        code: "NBID72",
        sections: { "Specific information": sentence },
      })
    ).toMatchObject({ excludes: ["NBID86"], unknown: [] });
  });

  it("stops at a sentence it doesn't know", () => {
    expect(read("Something new about TAMS75.").unknown).toHaveLength(1);
    expect(read("Only one of these fits in a degree.").unknown).toHaveLength(1);
  });
});

describe("the check of the finished file", () => {
  const file = readFileSync(
    path.join(import.meta.dirname, "../../data/courses.json"),
    "utf8"
  );
  const broken = (change: (catalogue: Catalogue) => void) => {
    const catalogue: Catalogue = JSON.parse(file);
    change(catalogue);
    return findProblems(catalogue);
  };

  it("passes the file in the repo", () => {
    expect(broken(() => undefined)).toEqual([]);
  });

  it.each<[string, (catalogue: Catalogue) => void]>([
    [
      "a missing name",
      ({ courses }) => Object.assign(courses[0], { name: "" }),
    ],
    [
      "credits as text",
      ({ courses }) => Object.assign(courses[0], { credits: "6" }),
    ],
    [
      "an unknown level",
      ({ courses }) => Object.assign(courses[0], { levelCode: "B1" }),
    ],
    [
      "no offering",
      ({ courses }) => Object.assign(courses[0], { offerings: [] }),
    ],
    [
      "an exclusion that is no code",
      ({ courses }) => Object.assign(courses[0], { excludes: ["TDDD"] }),
    ],
    ["a course twice", ({ courses }) => courses.push(courses[0])],
  ])("stops %s", (_name, change) => {
    expect(broken(change)).toHaveLength(1);
  });
});
