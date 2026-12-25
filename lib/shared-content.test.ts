import { describe, expect, it, vi } from "vitest";
import { getCourse } from "@/lib/catalogue";
import { findSharedContent } from "./shared-content";

vi.mock("server-only", () => ({}));

const read = (...ids: string[]) =>
  findSharedContent(ids.flatMap((id) => getCourse(id) ?? []));

describe("findSharedContent", () => {
  it("finds what two courses both speak of, and what else each has", () => {
    const { own, shared } = read("TDDE01", "TBMI26");
    expect(shared).toHaveLength(1);
    expect(shared[0].words).toContain("machine learning");
    expect(own.map(({ id }) => id)).toEqual(["TDDE01", "TBMI26"]);
    expect(own[0].words).not.toContain("machine learning");
  });

  it("says which of several courses share a word", () => {
    const { shared } = read("TDDE01", "TBMI26", "TSBB34", "TDDD04");
    expect(shared.map(({ ids }) => ids)).toContainEqual(["TDDE01", "TBMI26"]);
  });

  it("shows no word that is no subject when it stands alone", () => {
    const shown = [
      read("TDDC17", "TNM096"),
      read("TDDD04", "TDTS08"),
      read("TDDE01", "TNK130"),
    ].flatMap(({ own, shared }) =>
      [...own, ...shared].flatMap(({ words }) => words)
    );
    for (const word of [
      "worlds",
      "option",
      "orientation",
      "neighbors",
      "branch",
      "buses",
    ]) {
      expect(shown).not.toContain(word);
    }
  });

  it("finds nothing where there is nothing", () => {
    expect(read("TEAE01", "TMKT74").shared).toEqual([]);
  });
});
