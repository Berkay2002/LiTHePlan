import { describe, expect, it } from "vitest";
import { getSafeRedirectPath } from "./safe-redirect";

const ORIGIN = "https://litheplan.vercel.app";

describe("getSafeRedirectPath", () => {
  it.each([
    [null, "/"],
    ["/profile/edit?term=7#top", "/profile/edit?term=7#top"],
    ["https://evil.example", "/"],
    ["//evil.example", "/"],
    ["/\\evil.example", "/"],
    ["javascript:alert(1)", "/"],
    ["http://", "/"],
    ["blob:https://litheplan.vercel.app/x", "/"],
    ["/.//evil.example", "/"],
  ])("turns %j into %j", (next, path) => {
    expect(getSafeRedirectPath(next, ORIGIN)).toBe(path);
  });

  it.each(["@evil.example", ".evil.example", ":pw@evil.example"])(
    "keeps the visitor on this site for %j",
    (next) => {
      const target = `${ORIGIN}${getSafeRedirectPath(next, ORIGIN)}`;
      expect(new URL(target).origin).toBe(ORIGIN);
    }
  );
});
