import { expect, type Page, test } from "@playwright/test";
import { allCourses } from "./helpers/courses";
import { leavePlan, planOf, student } from "./helpers/student";

const answer = (page: Page) => page.getByRole("heading", { level: 1 });
const saved = (page: Page) =>
  page.evaluate(() => localStorage.getItem("student_profile") ?? "");

test("says whether courses can be taken together", async ({ page }) => {
  for (const [codes, words] of [
    ["TDDE01-TBMI26", "Both fit TDDE01 in term 7 or 9, TBMI26 in term 8"],
    [
      "TDDD04-TDTS08",
      "Both fit, in different terms TDTS08 in term 7, TDDD04 in term 9",
    ],
    [
      "TDDC17-TNM096",
      "Only one counts in the same degree, says the university",
    ],
    ["TDDC17-TNM096-TBMI26", "Two of the three fit without TDDC17 or TNM096"],
  ]) {
    await page.goto(`/compare/${codes}`);
    await expect(answer(page)).toHaveText(words);
  }
});

test("tells what is wrong with a link and shows the rest", async ({ page }) => {
  await page.goto("/compare/TDDE01-TDDE01-XXXX99-TBMI26-TSBB34-TDDD04-TSBK07");
  await expect(
    page.getByText("No course here has the code XXXX99")
  ).toBeVisible();
  await expect(page.getByText("TDDE01 stood more than once")).toBeVisible();
  await expect(page.getByText("TDDD04 and TSBK07 are left out")).toBeVisible();
  await expect(answer(page)).toContainText("All three fit");

  await page.goto("/compare/tdde01-tbmi26");
  await expect(page).toHaveURL(/\/compare\/TDDE01-TBMI26$/);
});

test("adds a course, takes one out, and chooses one into the plan", async ({
  page,
}) => {
  await page.goto("/compare/TDDE01-TBMI26");
  await page.getByRole("button", { name: "Add a course" }).click();
  await page.getByRole("searchbox", { name: "Search courses" }).fill("TSBB34");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Computer Vision for Video Analysis/ })
    .click();
  await expect(page).toHaveURL(/TDDE01-TBMI26-TSBB34$/);
  await expect(answer(page)).toContainText("All three fit");

  await page
    .getByRole("link", { name: "Take TDDE01 out of the comparison" })
    .click();
  await expect(page).toHaveURL(/\/compare\/TBMI26-TSBB34$/);
  await expect(answer(page)).toHaveText("Both fit in term 8");

  await page.getByRole("button", { name: "Add to term 8: TBMI26" }).click();
  await expect(page.getByText("In your plan, term 8")).toBeVisible();
  await expect(page.getByText("Fits your plan")).toBeVisible();
  expect(await saved(page)).toContain("TBMI26");
  await page.getByRole("button", { name: "Remove TBMI26 from term 8" }).click();
  await expect.poll(() => saved(page)).not.toContain("TBMI26");
});

test("offers no term that only master’s programmes have, without a programme", async ({
  page,
}) => {
  await page.goto("/compare/TDDD04-TDTS08");
  await expect(
    page.getByRole("button", { name: "Add to term 7: TDTS08" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: /term/i })
  ).toHaveText(["Term 7", "Term 9", "Not both in term 7"]);
});

test("shows what it answers before anything is chosen", async ({ page }) => {
  await page.goto("/compare");
  await page.getByRole("link", { name: /They clash/ }).click();
  await expect(page).toHaveURL(/\/compare\/TDDD48-TDDE41$/);
  await expect(answer(page)).toHaveText("They clash every time they are given");
});

test("asks for the term when a course has several", async ({ page }) => {
  await page.goto("/compare/TDDE01-TBMI26");
  await page.getByRole("button", { name: "Add to my plan: TDDE01" }).click();
  await student(page).chooseTerm("TDDE01", 9);
  await expect(page.getByText("In your plan, term 9")).toBeVisible();
});

test("says how the courses stand to the plan and the programme", async ({
  context,
  page,
}) => {
  await leavePlan(context, planOf(allCourses, { 7: [], 8: ["TNM096"], 9: [] }));
  await page.goto("/compare/TDDC17-TBMI26");
  await expect(
    page.getByText("Not together with TNM096, which you have")
  ).toBeVisible();
  await page.getByRole("combobox", { name: "Programme" }).click();
  await page
    .getByRole("option", { name: "Computer Science and Engineering" })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "In your programme" })
  ).toBeVisible();
});

test("counts terms from 1 for master’s courses, in the drawing and the button", async ({
  page,
}) => {
  await page.goto("/compare/NBID85-NBID89");
  await expect(answer(page)).toContainText("NBID85 in term 1");
  await expect(
    page.getByRole("button", { name: "Add to term 1: NBID85" })
  ).toBeVisible();
  // A course without hours in the timetable yet is never said to have no teaching
  await expect(page.getByText("No hours scheduled yet")).toBeVisible();
});

test("draws parts that replace each other inside the page", async ({
  page,
}) => {
  await page.goto("/compare/TATA74-TNE110");
  await expect(
    page.getByText("Some parts of TATA74 replace each other")
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("compares, and adds a course by its code", async ({ page }) => {
    await page.goto("/compare/TDDE01-TBMI26");
    await expect(answer(page)).toContainText("Both fit");
    await expect(page.getByText("6 more scheduled hours")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add" })).toHaveCount(0);
    await page.getByLabel("Add by course code").fill("tsbb34");
    await page.getByRole("button", { name: "Compare" }).click();
    await expect(page).toHaveURL(/\/compare\/TDDE01-TBMI26-TSBB34$/);
  });
});

test("draws the points the university typed as a list", async ({ page }) => {
  await page.goto("/compare/TDDE16-TEIM11");
  const before = page.locator("section", {
    has: page.getByRole("heading", { name: "What you should know before" }),
  });
  await expect(before.locator("li li").first()).toContainText(
    "discrete mathematics"
  );
  await expect(before).not.toContainText("•");
});

test("closing the search gives the keyboard back to what opened it", async ({
  page,
}) => {
  await page.goto("/compare/TDDE01-TSBK07");
  const add = page.getByRole("button", { name: "Add a course" });
  await add.click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(add).toBeFocused();
});
