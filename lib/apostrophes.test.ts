import { expect, it } from "vitest";
import data from "@/data/courses.json";
import removed from "@/data/removed-courses.json";
import { withApostrophes } from "./apostrophes";

it("sets real apostrophes, and leaves quotation marks and everything else alone", () => {
  expect(
    withApostrophes({
      name: "Master's Programme",
      texts: ["the students' ability", "so-called 'big data' problem", 7, null],
    })
  ).toEqual({
    name: "Master’s Programme",
    texts: ["the students’ ability", "so-called 'big data' problem", 7, null],
  });
  const shown = JSON.stringify(withApostrophes(data));
  expect(shown.replaceAll("’", "'")).toBe(
    JSON.stringify(data).replaceAll("’", "'")
  );
  expect(shown).not.toMatch(/\p{L}'\p{L}/u);
});

it("has them in the file that is written by hand", () => {
  expect(JSON.stringify(removed)).not.toMatch(/\p{L}'\p{L}/u);
});
