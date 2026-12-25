import { describe, expect, it } from "vitest";
import { describeNotGiven } from "@/lib/not-given";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { Course, Programme } from "@/types/course";

const row = (code: string, term: MasterProgramTerm) => ({
  code,
  ecv: "E",
  specialisation: null,
  term,
});
const course = {
  inProgrammes: [row("6CDDD", 7), row("6MDES", 9)],
} as Pick<Course, "inProgrammes">;
const words = (code: string | null, kind: Programme["kind"] = "master") =>
  describeNotGiven(
    course,
    { givenIn: [9], term: 7 },
    {
      name: (term) => term - 6,
      programme: code ? { code, kind } : null,
      whose: "your",
    }
  );

describe("a course in a term it isn't for", () => {
  it("speaks of the programme's plan when others have it then", () => {
    expect(words("6MDES")).toBe(
      "is in your programme’s plan in term 3, not term 1"
    );
  });

  it("speaks of the kind of programme when the course isn't in the student's own plan", () => {
    expect(words("6MICS")).toBe(
      "is given in term 3 for master’s programmes, not term 1"
    );
  });

  it("speaks of engineers when no programme is chosen", () => {
    expect(words(null)).toBe(
      "is given in term 3 for civilingenjör programmes, not term 1"
    );
  });

  it("says it isn't given only when no programme has it then", () => {
    const rest = {
      name: (term: number) => term,
      programme: null,
      whose: "this",
    } as const;
    expect(describeNotGiven(course, { givenIn: [7, 9], term: 8 }, rest)).toBe(
      "is given in terms 7 and 9, not term 8"
    );
  });
});
