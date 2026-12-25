import { expect, type Page, test } from "@playwright/test";
import { isComputer, student } from "./helpers/student";

const PLANNER = "/courses?programme=6CDDD&demo=half";

/** From another page, so that there is somewhere to go back to. */
const arrive = async (page: Page, address: string) => {
  await page.goto("/privacy");
  if (address.startsWith("/courses")) {
    await student(page).openCourses(address.slice("/courses".length));
  } else {
    await page.goto(address);
  }
};

const back = (page: Page) => page.evaluate(() => history.back());

const press = (page: Page, name: RegExp | string) =>
  page.getByRole("button", { name }).filter({ visible: true }).first().click();

const place = (page: Page) =>
  page.evaluate(() => ({ address: location.href, top: scrollY }));

const openCourse = async (page: Page) => {
  const link = page.locator(".results .row-link").nth(12);
  await link.scrollIntoViewIfNeeded();
  // The strip settles while the page scrolls.
  await page.waitForTimeout(400);
  await link.click();
};

/** Everything that opens over a page, and how. */
const SHEETS: Record<
  string,
  { at: string; on?: "computer" | "phone"; open: (page: Page) => unknown }
> = {
  "a course": { at: PLANNER, open: openCourse },
  "a course in the plan": {
    at: "/profile/edit?demo=half",
    open: async (page) => (await student(page).inPlan("TSBK07", 8)).click(),
  },
  "a question about the plan": {
    at: PLANNER,
    open: async (page) => {
      await student(page).search("TANA21");
      await student(page).add("TANA21");
    },
  },
  filters: {
    at: PLANNER,
    on: "phone",
    open: (page) => press(page, /^Filters/),
  },
  "a field's long list": {
    at: "/profile/edit?demo=half",
    open: (page) =>
      page.getByRole("combobox", { name: "Your programme" }).click(),
  },
  "the menu": {
    at: "/about",
    on: "phone",
    open: (page) => press(page, "Menu"),
  },
  "the programme": {
    at: PLANNER,
    open: (page) => press(page, "Change programme"),
  },
  "the programme, on the first page": {
    at: "/",
    open: (page) =>
      page.getByRole("link", { name: "Choose your programme" }).first().click(),
  },
};

for (const [name, { at, on, open }] of Object.entries(SHEETS)) {
  test(`Back closes ${name} and stays on the page`, async ({ page }, info) => {
    // biome-ignore lint/suspicious/noSkippedTests: a phone has sheets that a computer has no need of
    test.skip(on !== undefined && on !== info.project.name, `Only on a ${on}`);
    await arrive(page, at);
    await open(page);
    const sheet = page
      .locator("[role=dialog], [role=listbox]")
      .filter({ visible: true });
    await expect(sheet).toHaveCount(1);
    const before = await place(page);

    await back(page);
    await expect(sheet).toHaveCount(0);
    expect(await place(page)).toEqual(before);

    // And there is nothing left of it: the next one leaves.
    await back(page);
    await expect(page).toHaveURL(/privacy/);
  });
}

test("a sheet that is closed by its own button leaves nothing in the history", async ({
  page,
}) => {
  await arrive(page, PLANNER);
  const sheet = page.getByRole("dialog");
  for (let time = 0; time < 3; time++) {
    await page.locator(".results .row-link").nth(time).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toHaveCount(0);
  }
  // Forward finds no sheet either.
  await page.evaluate(() => history.forward());
  await page.waitForTimeout(300);
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/\/courses/);

  await back(page);
  await expect(page).toHaveURL(/privacy/);
});

test("what is chosen in the filters stays when Back closes them, and the address says it", async ({
  page,
}, info) => {
  // biome-ignore lint/suspicious/noSkippedTests: a phone has sheets that a computer has no need of
  test.skip(
    info.project.name === "computer",
    "A computer has them on the page"
  );
  await arrive(page, PLANNER);
  await press(page, /^Filters/);
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await sheet.getByRole("button", { name: /^Term 8/ }).click();
  await back(page);
  await expect(sheet).toHaveCount(0);

  await expect(page).toHaveURL(/term=8/);
  await expect(
    page.getByRole("button", { exact: true, name: "Term 8" })
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page).toHaveURL(/term=8/);
  await back(page);
  await expect(page).toHaveURL(/privacy/);
});

test("a page opened from a sheet: Back leads to the list as it was left", async ({
  page,
}) => {
  await arrive(page, PLANNER);
  await openCourse(page);
  const before = await place(page);
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("link", { name: /More about it/ }).click();
  await expect(page).toHaveURL(/\/course\//);

  // The walk through the list still knows its way back.
  const next = page.getByRole("link", { name: /next/i }).first();
  const first = page.url();
  await next.click();
  // Back within the same few hundredths of a second, which only a script manages, finds the list anew, at its top
  await expect(page).not.toHaveURL(first);

  await back(page);
  await expect(page).toHaveURL(before.address);
  await expect(sheet).toHaveCount(0);
  await expect
    .poll(async () => Math.abs((await place(page)).top - before.top))
    .toBeLessThan(isComputer(page) ? 30 : 60);
  await back(page);
  await expect(page).toHaveURL(/privacy/);
});

test("a page opened from the menu or from the search in it takes the sheet's place", async ({
  page,
}, info) => {
  // biome-ignore lint/suspicious/noSkippedTests: a phone has sheets that a computer has no need of
  test.skip(info.project.name === "computer", "Only a phone has the menu");
  await arrive(page, "/about");
  await press(page, "Menu");
  await press(page, "Find a course");
  const finder = page.getByRole("dialog", { name: "Find a course" });
  await finder.getByRole("searchbox").fill("TDDE01");
  await finder.locator(".row-link").first().click();
  await expect(page).toHaveURL(/\/course\/TDDE01/);
  await expect(finder).toHaveCount(0);

  await press(page, "Menu");
  await page
    .getByRole("dialog", { name: "Menu" })
    .getByRole("link", { name: "How it works" })
    .click();
  await expect(page).toHaveURL(/\/about/);

  for (const address of [/\/course\/TDDE01/, /\/about/, /privacy/]) {
    await back(page);
    await expect(page).toHaveURL(address);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("a question that takes the place of a course's sheet closes with one Back too", async ({
  page,
}) => {
  const me = student(page);
  await arrive(page, "/courses");
  await me.findAndAdd("TANA24", 7);
  await me.search("TANA21");
  await page.locator(".results .row-link").first().click();
  await page
    .getByRole("dialog", { name: "TANA21" })
    .getByRole("button", { name: /^Add to/ })
    .first()
    .click();
  const question = page.getByRole("dialog", { name: "TANA21 or TANA24" });
  await expect(question).toBeVisible();
  await back(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await me.expectPlan({ 7: expect.arrayContaining(["TANA24"]) });
  await expect(page).toHaveURL(/q=TANA21/);
  await back(page);
  await expect(page).toHaveURL(/privacy/);
});

test("a page that is loaded again with a sheet open needs one Back, not two", async ({
  page,
}) => {
  await arrive(page, PLANNER);
  await page.locator(".results .row-link").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.reload();
  await expect(page.locator(".results .row-link").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(300);
  await back(page);
  await expect(page).toHaveURL(/privacy/);
});
