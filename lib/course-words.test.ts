import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import type { ListedCourse, Programme, StudyTerm } from "@/types/course";
import { describePart, describePlaces, describeWhen } from "./course-words";
import { findOccasions, keepOccasion, withOccasion } from "./occasions";
import { findProgrammes, shortenProgramme } from "./programme-search";

const courses = data.courses as unknown as ListedCourse[];
const programmes = data.programmes as unknown as Programme[];
const get = (id: string) =>
  courses.find((course) => course.id === id) as ListedCourse;
const programme = (code: string) =>
  programmes.find((value) => value.code === code);
const same = (term: StudyTerm) => term;

describe("when a course is given", () => {
  it("names terms with the same time together", () => {
    expect(describeWhen(get("TDDE15"), 9, same)).toMatch(
      /^Term (7 or )?9, period \d, block \d$/
    );
    expect(describeWhen(get("TSBK07"), 8, same)).toBe(
      "Term 8, period 1, block 4, then period 2, block 1"
    );
  });

  it("says that other terms have other times", () => {
    expect(describeWhen(get("TDDD12"), 8, same)).toBe(
      "Term 8, period 2, block 4 (other times in term 7 and 9)"
    );
  });

  it("numbers a master's programme's terms from 1", () => {
    expect(describeWhen(get("TSBK07"), 8, (term) => term - 6)).toMatch(
      /^Term 2,/
    );
  });

  it("has words for every course in every term", () => {
    for (const course of courses) {
      for (const { term } of course.offerings) {
        expect(describePlaces(course, term), course.id).toMatch(
          /^(both periods|period [12]), (blocks? \d|no set block)/
        );
      }
    }
  });
});

describe("a course given twice in a term", () => {
  it("offers both occasions, and only the programme's own", () => {
    expect(findOccasions(get("TSBK38"), 8, null)).toHaveLength(2);
    expect(findOccasions(get("TSBK38"), 8, "6CMEN")).toHaveLength(1);
    expect(describePlaces(get("TEAE01"), 7, "6CKEB")).toBe(
      "period 1, block 2, or period 2, block 2"
    );
  });

  it("keeps the chosen occasion when the saved course is refreshed", () => {
    const course = get("TEAE01");
    for (const occasion of findOccasions(course, 7, null)) {
      const saved = JSON.parse(JSON.stringify(withOccasion(course, occasion)));
      expect(keepOccasion(course, saved).offerings[0]).toBe(occasion);
    }
    expect(keepOccasion(course, { ...course, offerings: undefined })).toBe(
      course
    );
  });
});

describe("a course's part in a programme", () => {
  it("says what is compulsory, and what doesn't count", () => {
    expect(describePart(get("TDDD89"), programme("6CDDD"))).toEqual([
      "Compulsory",
    ]);
    expect(describePart(get("TMPP02"), programme("6CMMM"))).toEqual([
      "Voluntary, doesn’t count in the degree",
    ]);
    expect(describePart(get("TMPP02"), programme("6CDDD"))).toEqual([]);
  });
});

describe("finding a programme", () => {
  const codes = (text: string) =>
    findProgrammes(programmes, text).map(({ code }) => code);

  it("knows both languages, the code and half words", () => {
    expect(codes("datateknik")).toEqual(["6CDDD"]);
    expect(codes("computer sci")).toEqual(["6CDDD", "6CMJU", "6MICS"]);
    expect(codes("maskin")).toEqual(["6CMMM", "6MMEC"]);
    expect(codes("6cyyy")).toEqual(["6CYYY"]);
    expect(codes("master")).toEqual([]);
    expect(codes("ma")).toEqual([]);
  });

  it("drops what the group's heading says", () => {
    expect(shortenProgramme("Master's Programme in Design")).toBe("Design");
  });
});
