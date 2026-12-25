import { describe, expect, it } from "vitest";
import {
  compareHref,
  groupExams,
  hasWrittenExam,
  readCompared,
} from "./compare";

describe("the address of a comparison", () => {
  it("holds the codes in the order they were given", () => {
    expect(compareHref(["TDDE01", "TBMI26"])).toBe("/compare/TDDE01-TBMI26");
  });

  it("holds each course once, in capitals, and four at most", () => {
    expect(
      compareHref(["tdde01", "TDDE01", "TBMI26", "TSBK07", "TDDD04", "TDTS08"])
    ).toBe("/compare/TDDE01-TBMI26-TSBK07-TDDD04");
  });

  it("can be read back", () => {
    expect(readCompared("TDDE01-TBMI26")).toEqual({
      codes: ["TDDE01", "TBMI26"],
      repeated: [],
      tooMany: [],
    });
  });

  it("is read when it was typed by hand or changed by a chat program", () => {
    expect(readCompared("tdde01, tbmi26+TDDE01-.").codes).toEqual([
      "TDDE01",
      "TBMI26",
    ]);
    expect(readCompared("---").codes).toEqual([]);
  });

  it("says which ones stood twice", () => {
    expect(readCompared("A1-B2-a1").repeated).toEqual(["A1"]);
  });

  it("says which ones there was no room for", () => {
    expect(readCompared("A1-B2-C3-D4-E5-F6").tooMany).toEqual(["E5", "F6"]);
  });
});

describe("the written exam", () => {
  it("counts one that gives 0 hp, but not a voluntary one", () => {
    const exam = (name: string) => [
      { code: "KTR2", credits: 0, grading: "U, 3, 4, 5", name },
      { code: "UPG2", credits: 6, grading: "U, G", name: "Assignments" },
    ];
    expect(hasWrittenExam(exam("Written examination"))).toBe(true);
    expect(groupExams(exam("Written examination"))).toEqual([
      { credits: 6, kind: "UPG" },
    ]);
    expect(hasWrittenExam(exam("Optional written examination"))).toBe(false);
  });
});
