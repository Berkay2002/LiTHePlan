import { describe, expect, it } from "vitest";
import data from "@/data/course-details.json";
import catalogueFile from "@/data/courses.json";
import type { CourseDetails } from "@/lib/course-details";
import type { Catalogue } from "@/types/course";
import { findDetailProblems } from "./check";
import { readLiterature, readOutcomes } from "./details";
import { namedCourses, refuseCircles } from "./prerequisites";

const catalogue = catalogueFile as unknown as Catalogue;
const details = data as Record<string, CourseDetails>;

/**
 * Read off the course pages by hand in December 2026, not copied from the parser.
 * [scheduled, self-study] hours, number of outcomes, the start of the first, titles of the literature, courses named.
 */
const READ_BY_HAND: [
  string,
  [number, number],
  number,
  string | null,
  string[],
  string[],
][] = [
  // Plain lists; prerequisites that are subjects, "Statistics" and "Linear Algebra"
  [
    "TDDE01",
    [48, 112],
    5,
    "use relevant concepts and methods in machine learning",
    [
      "Pattern Recognition and Machine Learning",
      "The Elements of Statistical Learning: Data Mining, Inference and Prediction",
    ],
    [],
  ],
  // The page breaks the last point in two: "formulate," and "solve, and evaluate…"
  [
    "TBMT44",
    [46, 114],
    4,
    "describe and analyze continuous-time",
    [
      "Circuits, signals, and systems for bioengineers. a MATLAB-based introduction. [Elektronisk resurs]",
    ],
    [],
  ],
  // The last point stands below the list
  ["TSTE28", [50, 110], 8, "explain and analyze the function of DC-DC", [], []],
  // Points that hold a line break; "Introduction to optimization." is a course
  ["TAOP24", [40, 120], 4, "M1 (modelling):", [], ["TAOP07"]],
  // Text only, and literature in two groups
  [
    "THEN18",
    [48, 112],
    0,
    null,
    [
      "Academic writing : a handbook for international students",
      "Additional materials supplied by the Department (via Lisam).",
      "Advanced grammar in use : a self-study reference and practice book for advanced learners of English, with answers.",
    ],
    [],
  ],
  // An introduction of two paragraphs
  [
    "TMQU46",
    [48, 112],
    6,
    "Use fundamental principles, practices, and techniques",
    [
      "Kvalitetsutveckling : en översikt.",
      "Compendium and articles that are distributed during the course.",
    ],
    [],
  ],
  // "Fastställs senare"
  ["TDDC34", [48, 112], 0, null, [], []],
  // Bullets typed by hand, literature without a list, no teaching
  [
    "TFKE59",
    [52, 108],
    4,
    "perform stoichiometric calculations.",
    [
      "Zumdahl & Zumdahl, Chemistry senaste upplagan / newest edition Material på LISAM / Material from the department found at LiSAM",
    ],
    [],
  ],
  // Only in Swedish
  [
    "TEAE09",
    [48, 112],
    4,
    "redogöra för grunderna i och uppbyggnaden av svensk",
    [
      "Rättsregler : en introduktion till juridiken.",
      "Den svenska miljörätten.",
      "For any other literature in the course, see the tab “Additional documents”",
    ],
    [],
  ],
  // The prerequisites are the name of one course
  ["TFYB03", [48, 112], -1, null, [], ["TFFY54"]],
  // "TDTS06, TDDE35/TDDD93, TDTS11, eller TDTS04": two are in the catalogue
  ["TDTS21", [30, 130], -1, null, [], ["TDTS04", "TDTS06"]],
  // No hours planned
  ["TGT100", [0, 160], -1, "Define and explain key concepts", [], []],
  // Almost only the student's own work
  [
    "TFYA17",
    [8, 152],
    3,
    "Structure and delimit a physical problem",
    ["Current scientific articles."],
    [],
  ],
  // More teaching than most, and no list of books yet
  [
    "TDDE10",
    [86, 74],
    3,
    "use basic Java-syntax",
    ["Course litterature will be available online."],
    [],
  ],
];

describe("courses read by hand", () => {
  it.each(READ_BY_HAND)("%s", (id, [
    scheduled,
    self,
  ], points, first, titles, buildsOn) => {
    const course = catalogue.courses.find((one) => one.id === id);
    expect(course?.hours).toEqual({ scheduled, self });
    const own = details[id];
    expect(own.buildsOn).toEqual(buildsOn);
    if (points >= 0) {
      expect(own.outcomes.points).toHaveLength(points);
    }
    if (titles.length > 0) {
      expect(own.literature.map(({ title }) => title)).toEqual(titles);
    }
    expect(own.outcomes.points[0]?.startsWith(first ?? "") ?? !first).toBe(
      true
    );
  });

  it("keeps the end of an outcome that the page broke in two", () => {
    expect(details.TBMT44.outcomes.points[3]).toMatch(
      /^formulate, solve, and evaluate signal processing problems/
    );
    expect(details.TSTE28.outcomes.points.at(-1)).toBe(
      "define the base requirements for selection of components in converter design"
    );
  });

  it("says nothing where the page says nothing", () => {
    expect(details.TFKE59.teaching).toBeNull();
    expect(details.TGT100.teaching).toBeNull();
    expect(details.TDDC34.literature).toEqual([]);
  });

  it("finds the obvious neighbours, and no course that can't be combined", () => {
    const close = (id: string) => details[id].alike.map((one) => one.id);
    expect(close("TDTS06")).toContain("TSIN01");
    expect(close("TMMV08")[0]).toBe("TMMV07");
    expect(close("TNM061")[0]).toBe("TSBK07");
    // The same course under two codes
    expect(close("TKMJ35")).not.toContain("TKMJ55");
  });
});

describe("learning outcomes", () => {
  it("reads marks typed by hand", () => {
    expect(
      readOutcomes(
        "<p>After the course the student can:</p><p>1. explain fields<br />2. use graphs</p>"
      )
    ).toEqual({
      intro: "After the course the student can:",
      points: ["explain fields", "use graphs"],
    });
  });

  it("keeps the heading of a second list", () => {
    expect(
      readOutcomes(
        "<p>You can</p><ul><li>explain A</li></ul><p>Skills</p><ul><li>use B</li></ul>"
      ).points
    ).toEqual(["explain A", "Skills:", "use B"]);
  });
});

describe("literature", () => {
  it("reads author, year, title and the group it stands in", () => {
    expect(
      readLiterature(
        '<h3>Compulsory literature</h3><h4>Books</h4><ul class="syllabus-literature-items"><li>Bailey, Stephen,  (2018)  <i>Academic writing</i>  <br>ISBN: 9781138048737, 9781138048744</li></ul>'
      )
    ).toEqual([
      {
        author: "Bailey, Stephen",
        note: "Compulsory literature\nISBN: 9781138048737",
        title: "Academic writing",
        year: "2018",
      },
    ]);
  });

  it("stops at a heading it doesn't know", () => {
    expect(() =>
      readLiterature(
        '<h3>Films</h3><ul class="syllabus-literature-items"><li>Alien</li></ul>'
      )
    ).toThrow("Films");
  });
});

describe("courses that prerequisites name", () => {
  const known = [
    { code: "TDDC17", names: ["Artificial Intelligence"] },
    { code: "TDDX01", names: ["Introduction to Artificial Intelligence"] },
    { code: "TMHL22", names: ["Solid Mechanics", "Hållfasthetslära"] },
    { code: "TPPE29", names: ["Financial Markets and Instruments"] },
    { code: "TPPX01", names: ["Economics"] },
    { code: "TPPX02", names: ["Economics"] },
  ];
  const ours = new Set(["TDDC17", "TMHL22", "TPPE29", "TPPX01"]);
  const find = (text: string, code = "TDDE91") =>
    namedCourses(code, [text], known, ours);

  it("finds a code and an exact name, also in another case", () => {
    expect(find("financial markets and instruments, TMHL22.")).toEqual([
      "TMHL22",
      "TPPE29",
    ]);
  });

  it("takes the longest name, and whole words only", () => {
    expect(find("Introduction to Artificial Intelligence")).toEqual([]);
    expect(find("Artificial Intelligences")).toEqual([]);
    expect(find("Artificial Intelligence")).toEqual(["TDDC17"]);
  });

  it("leaves a subject out, and a name that two courses have", () => {
    expect(find("Solid Mechanics, Economics")).toEqual([]);
    // Means the course in TDDE91 only
    expect(find("Artificial Intelligence", "TNM108")).toEqual([]);
  });

  it("never lets a course build on itself, straight or in a circle", () => {
    expect(find("TPPE29", "TPPE29")).toEqual([]);
    expect(() =>
      refuseCircles(
        new Map([
          ["A", ["B"]],
          ["B", ["C"]],
          ["C", ["A"]],
        ])
      )
    ).toThrow("A > B > C > A");
  });
});

describe("the check of the finished details", () => {
  const broken = (change: (all: Record<string, CourseDetails>) => void) => {
    const all = structuredClone(details);
    change(all);
    return findDetailProblems(catalogue, all).length;
  };

  it("passes the file in the repo", () => {
    expect(findDetailProblems(catalogue, details)).toEqual([]);
  });

  it.each<[string, (all: Record<string, CourseDetails>) => void]>([
    [
      "a course without details",
      (all) => Reflect.deleteProperty(all, "THEN18"),
    ],
    ["an unknown course", (all) => Object.assign(all, { XXXX01: all.THEN18 })],
    ["a one-sided pair", (all) => all.THEN18.buildsOn.push("TDDE01")],
    [
      "close courses that can't be combined",
      (all) => all.TKMJ35.alike.splice(0, 9, { id: "TKMJ55", words: ["a"] }),
    ],
    [
      "a course without outcomes",
      (all) =>
        Object.assign(all.THEN18, { outcomes: { intro: null, points: [] } }),
    ],
  ])("stops %s", (_name, change) => {
    expect(broken(change)).toBe(1);
  });
});
