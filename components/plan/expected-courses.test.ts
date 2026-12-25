import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type ClashIssue,
  findPlanIssues,
  findWaysOut,
} from "@/lib/plan-checks";
import { createPlanStore, PLAN_STORAGE_KEY } from "@/lib/plan-store";
import { expectCourses, isOlder } from "./expected-courses";

const folder = path.join(
  import.meta.dirname,
  "../../tests/fixtures/saved-plans"
);

const open = (file: string) =>
  createPlanStore(() => ({
    getItem: (key) =>
      key === PLAN_STORAGE_KEY
        ? readFileSync(path.join(folder, file), "utf8")
        : null,
    removeItem: () => undefined,
    setItem: () => undefined,
  })).getSnapshot().plan;

describe("what a saved plan expects of the course list", () => {
  it.each(readdirSync(folder))("can be read from %s", (file) => {
    const plan = open(file);
    const courses = expectCourses(plan, "6CDDD");
    const issues = findPlanIssues(plan, courses);
    expect(courses.size).toBeGreaterThan(0);
    for (const issue of issues.filter(
      (one): one is ClashIssue => one.type === "clash"
    )) {
      expect(findWaysOut(plan, issue, courses)).toBeInstanceOf(Array);
    }
    expect(isOlder(plan)).toBe(!file.includes("with-offerings"));
  });

  it("counts a course the university has taken away as gone", () => {
    const [file] = readdirSync(folder);
    const plan = open(file);
    const [id] = expectCourses(plan, null).keys();
    const issues = findPlanIssues(plan, expectCourses(plan, null, { [id]: 1 }));
    expect(issues).toContainEqual(
      expect.objectContaining({ courseId: id, type: "not-in-catalogue" })
    );
  });
});
