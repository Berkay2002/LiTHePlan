import { expect, type Page, test } from "@playwright/test";

/** Scrolls until the plan has risen and lies flat: only then can all of its places be pressed. */
const raiseBoard = async (page: Page) => {
  await page.goto("/");
  await page
    .locator(".landing-words")
    .evaluate((words: HTMLElement) =>
      scrollTo({ behavior: "instant", top: words.offsetHeight + 80 })
    );
};

const openPlace = (page: Page, where: string) =>
  page.getByRole("link", { name: new RegExp(`^\\d+ fit in ${where}`) });

test("an open place on the start page shows the same number of courses by name", async ({
  page,
}) => {
  await raiseBoard(page);
  const place = openPlace(page, "term 7, period 2, block 3");
  const count = Number.parseInt((await place.textContent()) ?? "", 10);
  expect(count).toBeGreaterThan(0);
  await place.click();
  const part = page.locator("#one-place");
  await expect(
    part.getByRole("heading", {
      name: `${count} fit term 7, period 2, block 3`,
    })
  ).toBeFocused();
  await expect(part.getByRole("listitem")).toHaveCount(count);
  await expect(part).toBeInViewport({ ratio: 0.5 });
});

test("a course goes into the example plan and comes out again", async ({
  page,
}) => {
  await page.goto("/");
  const part = page.locator("#one-place");
  const add = part
    .getByRole("button", { name: /^Add \w+ to the example/ })
    .first();
  const id = ((await add.getAttribute("aria-label")) ?? "").split(" ")[1];
  const open = page.locator(".landing-board .landing-open");
  const before = await open.count();
  await add.click();
  const out = part.getByRole("button", { name: /^Remove/ });
  await expect(out).toBeFocused();
  await expect(open).toHaveCount(before - 1);
  await expect(
    page.locator(".landing-board").getByText(id, { exact: true })
  ).toHaveCount(1);
  // It is an example: the student's own plan is as it was
  expect(
    await page.evaluate(() => localStorage.getItem("student_profile"))
  ).toBeNull();
  await out.click();
  await expect(open).toHaveCount(before);
  await expect(add).toBeFocused();
});

test("an open place never names a course that no longer fits", async ({
  page,
}) => {
  await raiseBoard(page);
  const other = openPlace(page, "term 7, period 2, block 3");
  const before = Number.parseInt((await other.textContent()) ?? "", 10);
  await expect(other).toContainText("Abstract Algebra");
  await openPlace(page, "term 7, period 1, block 3").click();
  // Abstract Algebra needs this place too
  await page
    .getByRole("button", { name: "Add TANA21 to the example plan" })
    .click();
  await expect(other).toContainText(`${before - 1}`);
  await expect(other).not.toContainText("Abstract Algebra");
});

test("the search on the start page leads to the list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Or search" }).fill("grafik");
  await page.getByRole("button", { name: "Search the courses" }).click();
  await expect(page).toHaveURL(/\/courses\?q=grafik$/);
  await expect(page.locator('a[href="/course/TSBK07"]').first()).toBeVisible();
});

test("the start page's numbers are the list's numbers", async ({ page }) => {
  await page.goto("/");
  const step = page.locator(".find-steps h3 a").nth(2);
  const count = (await step.locator("b").textContent()) ?? "";
  await step.click();
  await expect(page).toHaveURL(/\/courses\?programme=/);
  await expect(page.getByText(new RegExp(`^${count} courses`))).toBeVisible();
});

test("what builds on a course follows the term, on the start page too", async ({
  page,
}) => {
  await page.goto("/");
  const part = page.locator("#after");
  await expect(part).toContainText(/all \d+ come after it/);
  await part.getByRole("button", { name: "term 9" }).click();
  await expect(part).not.toContainText(/all \d+ come after it/);
});

test("a course the student isn't sure of is kept from the start page", async ({
  page,
}) => {
  await page.goto("/");
  const maybe = page.locator(".versus").getByRole("button", { name: "Maybe" });
  await maybe.first().click();
  await expect(
    page.locator(".versus").getByRole("button", { name: "On your maybe list" })
  ).toHaveCount(1);
  await page.goto("/courses?all=1");
  await expect(page.getByRole("checkbox", { name: "Maybe 1" })).toBeAttached();
});

test("the start page tells all of it without JavaScript", async ({ browser }, {
  project,
}) => {
  const context = await browser.newContext({
    ...project.use,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(
    page.locator("#one-place").getByRole("listitem")
  ).not.toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /to the example plan$/ })
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Choose your programme" })
    .last()
    .click();
  await expect(page).toHaveURL(/#programmes$/);
  await context.close();
});
