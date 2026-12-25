import { describe, expect, it } from "vitest";
import data from "@/data/courses.json";
import {
  type CourseText,
  countTerms,
  sharedTerms,
  termsOf,
} from "./course-terms";

const courses = data.courses as CourseText[];
const counts = countTerms(courses);
const find = (id: string) =>
  courses.find((course) => course.id === id) as CourseText;

describe("the words two courses share", () => {
  it("are the subject, in the course's own words", () => {
    const shared = sharedTerms(find("TDDE01"), find("TBMI26"), counts);
    expect(shared).toEqual(
      expect.arrayContaining(["machine learning", "support vector machines"])
    );
    // Said by the longer one already
    expect(shared).not.toContain("support vector");
  });

  it("are the same from both sides, but for the spelling", () => {
    const one = sharedTerms(find("TFYA39"), find("TNE105"), counts);
    const other = sharedTerms(find("TNE105"), find("TFYA39"), counts);
    expect(one).toHaveLength(other.length);
    expect(one).toContain("semiconductor devices");
  });

  it("keep the capitals of names and drop those of sentences", () => {
    expect(termsOf(find("TSRT14"), counts)).toEqual(
      expect.arrayContaining(["Kalman filter", "sensor fusion"])
    );
  });

  it("never hold a word that every syllabus has", () => {
    const dull = /^(?:course|student|method|system|analysis|model|project)s?$/i;
    expect(
      courses
        .flatMap((course) => termsOf(course, counts))
        .filter((term) => dull.test(term))
    ).toEqual([]);
  });

  it("are none where a page has no text, or another language", () => {
    expect(sharedTerms(find("TSBK38"), find("TINT01"), counts)).toEqual([]);
  });
});
