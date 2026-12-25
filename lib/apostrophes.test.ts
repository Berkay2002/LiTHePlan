import { expect, it } from "vitest";
import details from "@/data/course-details.json";
import data from "@/data/courses.json";
import removed from "@/data/removed-courses.json";
import type { Catalogue } from "@/types/course";
import { withApostrophes } from "./apostrophes";
import { removedCourses } from "./removed-courses";

it("sets real apostrophes and one kind of dash, and leaves quotation marks and everything else alone", () => {
  expect(
    withApostrophes({
      name: "Master's Programme",
      specialisation: "Wood - Material and Radar- and Sensor Systems",
      texts: ["the students' ability", "so-called 'big data' problem", 7, null],
    })
  ).toEqual({
    name: "Master’s Programme",
    specialisation: "Wood – Material and Radar- and Sensor Systems",
    texts: ["the students’ ability", "so-called 'big data' problem", 7, null],
  });
  const shown = JSON.stringify(withApostrophes(data));
  const plain = (text: string) =>
    text
      .replaceAll("’", "'")
      .replaceAll("–", "-")
      .replace(/\\u0002|\u200b|\u00ad/g, "");
  expect(plain(shown)).toBe(plain(JSON.stringify(data)));
  expect(shown).not.toMatch(/\p{L}'\p{L}/u);
});

it("leaves nothing invisible in a word", () => {
  expect(
    withApostrophes([
      "genera\u0002tive",
      "state\u00adof\u00adthe\u00ad art",
      "human\u00ad-computer",
      "two\nlines",
    ])
  ).toEqual(["generative", "state-of-the-art", "human-computer", "two\nlines"]);
  const shown = JSON.stringify(withApostrophes([data, details]));
  expect(shown).not.toMatch(/\\u00|[\u007f-\u009f\u00ad\u200b-\u200f\ufeff]/);
});

it("leaves no name with a hyphen for a dash, so a name is the same on every page", () => {
  const {
    courses,
    leftOut = [],
    programmes,
  } = withApostrophes(data) as unknown as Catalogue;
  const names = [
    ...[
      ...courses,
      ...leftOut,
      ...programmes,
      ...programmes.flatMap(({ specialisations }) => specialisations),
    ].flatMap(({ name, nameSv }) => [name, nameSv]),
    ...courses.flatMap(({ orientations = [] }) => orientations),
    ...removedCourses.flatMap(({ name, nameSv }) => [name, nameSv]),
  ];
  expect(names).toContain("Energy – Environment – Management");
  expect(names.filter((name) => name?.includes(" - "))).toEqual([]);
});

it("has them in the file that is written by hand", () => {
  expect(JSON.stringify(removed)).not.toMatch(/\p{L}'\p{L}/u);
});
