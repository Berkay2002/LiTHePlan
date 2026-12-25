import { expect, type Page, test } from "@playwright/test";
import { allCourses, programmeName } from "./helpers/courses";
import { leavePlan, planOf, student } from "./helpers/student";

const PROGRAMME = "6CDDD";
const PLAN = { 7: ["TDDE01"], 8: ["TDDD20", "TSBK07"], 9: ["TNM067"] };
const LINK = `/profile/${PROGRAMME}_7-TDDE01_8-TSBK07-TDDD20_9-TNM067`;

/** Presses the button and catches the address, whichever way the browser would have passed it on. */
const shareLink = async (page: Page) => {
  await page.getByRole("button", { name: "Share by link" }).click();
  const read = () => page.evaluate(() => sessionStorage.getItem("shared"));
  await expect.poll(read).toContain("/profile/");
  return (await read()) ?? "";
};

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const keep = (url: string) => {
      sessionStorage.setItem("shared", url);
      return Promise.resolve();
    };
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: ({ url }: { url: string }) => keep(url),
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: keep },
    });
  });
});

test("shares a plan with somebody who has none, and they take it over", async ({
  browser,
  context,
  page,
}) => {
  await leavePlan(context, planOf(allCourses, PLAN));
  await page.addInitScript((code) => {
    localStorage.setItem("litheplan-programme", code);
  }, PROGRAMME);
  const me = student(page);
  await me.openPlan();
  const link = await shareLink(page);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  const main = friend.getByRole("main");
  await expect(main).toContainText(programmeName(PROGRAMME));
  await expect(main).toContainText("4 courses");
  for (const code of Object.values(PLAN).flat()) {
    await expect(main).toContainText(code);
  }
  await friend.getByRole("button", { name: "Copy to my plan" }).click();
  const them = student(friend);
  await them.expectPlan(PLAN);
  await friend.getByRole("link", { name: "Open my plan" }).click();
  await them.expectShown(PLAN);
});

test("the link keeps which occasion of a course was chosen", async ({
  context,
  page,
}) => {
  // Given in both periods of the autumn, for different programmes.
  const plan = JSON.parse(planOf(allCourses, { 7: ["TEAE01"] }));
  const [course] = plan.terms[7];
  const starts = (offering: { periods: Record<string, number[]> }) =>
    offering.periods[1] ? 1 : 2;
  const here = course.offerings.filter(
    ({ term }: { term: number }) => term === 7
  );
  await leavePlan(
    context,
    JSON.stringify({
      ...plan,
      terms: {
        ...plan.terms,
        7: [{ ...course, offerings: [here[1], here[0]] }],
      },
    })
  );
  await student(page).openPlan();
  expect(await shareLink(page)).toContain(`TEAE01.${starts(here[1])}`);
});

test("a plan is only replaced after a question, and can be taken back", async ({
  context,
  page,
}) => {
  await leavePlan(context, planOf(allCourses, { 7: ["TANA24"] }));
  const me = student(page);
  await page.goto(LINK);
  await page.getByRole("button", { name: "Copy to my plan" }).click();
  const question = page.getByRole("dialog", { name: "Replace your own plan?" });
  await question.getByRole("button", { name: "Keep mine" }).click();
  await me.expectPlan({ 7: ["TANA24"], 8: [] });

  await page.getByRole("button", { name: "Copy to my plan" }).click();
  await question.getByRole("button", { name: "Replace my plan" }).click();
  await me.expectPlan(PLAN);

  await page.reload();
  await page.getByRole("button", { name: "Take my old plan back" }).click();
  await me.expectPlan({ 7: ["TANA24"], 8: [], 9: [] });
});

test("says what a link can't show", async ({ page }) => {
  await page.goto("/profile/7-TDDE01-XXXX99");
  const main = page.getByRole("main");
  await expect(main).toContainText("XXXX99");
  await expect(main).toContainText("No course here has this code.");

  expect((await page.goto("/profile/hello"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "This link is cut off"
  );
});

test("a shared plan can be read without scripts", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(LINK);
  await expect(page.getByRole("link", { name: /TSBK07/ })).toBeVisible();
});

test("without accounts nobody is asked to sign in, and an old saved link says why", async ({
  page,
}) => {
  await page.goto("/courses");
  await expect(page.getByRole("link", { name: /sign in/i })).toHaveCount(0);

  await page.goto("/login");
  await expect(page.getByRole("main")).toContainText(
    "Signing in isn’t available right now."
  );

  await page.goto("/profile/6f1b2c3d-1111-4222-8333-444455556666");
  await expect(
    page.getByRole("heading", { level: 1, name: /Saved plans can’t be opened/ })
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText(
    "we can’t tell whether this one is still there"
  );
});

test("a browser that refuses to copy still leads to the link", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const refuse = () => Promise.reject(new Error("Refused"));
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: refuse },
    });
  });
  await page.goto("/profile/edit?demo=half");
  await page.getByRole("button", { name: "Share by link" }).click();
  await expect(page.getByText("Couldn’t copy the link.")).toBeVisible();
  await page.getByRole("button", { name: "Open it" }).click();
  await expect(page).toHaveURL(/\/profile\/.*TDDE01/);
});
