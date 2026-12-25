import { expect, type Page, test } from "@playwright/test";
import { allCourses } from "./helpers/courses";
import { leavePlan, planOf, student } from "./helpers/student";

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

const PROGRAMME = "?programme=6CDDD";
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

const leaveMaybe = (page: Page, ids: string[]) =>
  page.addInitScript((text) => {
    if (!localStorage.getItem("maybe_courses")) {
      localStorage.setItem("maybe_courses", text);
    }
  }, JSON.stringify(ids));

const savedMaybe = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("maybe_courses") ?? "[]")
  );

const openSheet = async (page: Page, code: string) => {
  await student(page).row(code).locator(`a[href="/course/${code}"]`).click();
  const sheet = page.getByRole("dialog", { name: code });
  await expect(sheet).toBeVisible();
  return sheet;
};

/** Every course in the list, in its order. */
const shown = async (page: Page) => {
  // The count comes with the list
  await expect(page.locator(".list-count b")).toBeVisible();
  return page
    .locator(".rows .row-code")
    .filter({ visible: true })
    .allTextContents();
};

test("marks courses Maybe, shows only those, and leads on to compare them", async ({
  page,
}) => {
  const me = student(page);
  await me.openCourses(PROGRAMME);
  if (isPhone(page)) {
    const sheet = await openSheet(page, "TDDD89");
    await sheet.getByRole("button", { name: "Maybe" }).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
  } else {
    await me.row("TDDD89").hover();
    await me.row("TDDD89").getByRole("button", { name: "Maybe" }).click();
  }
  await expect(me.row("TDDD89")).toContainText("Maybe");

  const sheet = await openSheet(page, "TSIT02");
  const button = sheet.getByRole("button", { name: "Maybe" });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  // Beside the plan, and never in it
  expect(await savedMaybe(page)).toEqual(["TDDD89", "TSIT02"]);
  await me.expectPlan({});
  expect(Object.values(await me.savedPlan()).flat()).toEqual([]);

  await page.getByRole("checkbox", { name: "Maybe 2" }).check();
  await expect(page.getByRole("heading", { name: "Maybe" })).toBeVisible();
  await expect(page).toHaveURL(/maybe=1/);
  await expect
    .poll(async () => (await shown(page)).sort())
    .toEqual(["TDDD89", "TSIT02"]);

  // The address opens the same list
  await page.reload();
  await expect.poll(async () => (await shown(page)).length).toBe(2);
  await page.getByRole("link", { name: "Compare them" }).click();
  await expect(page).toHaveURL(/\/compare\/T\w+-T\w+$/);
});

test("a course taken off the list stays in its place until the list is asked anew", async ({
  page,
}) => {
  await leaveMaybe(page, ["TDDD89", "TSIT02"]);
  const me = student(page);
  await me.openCourses(`${PROGRAMME}&maybe=1`);
  const sheet = await openSheet(page, "TSIT02");
  await sheet.getByRole("button", { name: "Maybe" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("checkbox", { name: "Maybe 1" })).toBeChecked();
  await expect(me.row("TSIT02")).toBeVisible();
  await expect(me.row("TSIT02")).toContainText("Taken off the list");
  await expect(me.row("TDDD89")).not.toContainText("Taken off the list");

  await page.getByRole("checkbox", { name: "Maybe 1" }).uncheck();
  await page.getByRole("checkbox", { name: "Maybe 1" }).check();
  await expect.poll(() => shown(page)).toEqual(["TDDD89"]);
});

test("the number of courses stands clear of the name above it", async ({
  page,
}) => {
  for (const address of [`${PROGRAMME}&maybe=1`, "?all=1&maybe=1", PROGRAMME]) {
    await student(page).openCourses(address);
    // The number first: it is there once the list has loaded, the name before that
    const count = await page.locator(".list-count b").first().boundingBox();
    const name = await page.locator(".list-top h2").boundingBox();
    // The boxes have a little air of their own over and under the letters
    expect((count?.y ?? 0) + 4, address).toBeGreaterThanOrEqual(
      (name?.y ?? 0) + (name?.height ?? 0)
    );
  }
});

test("a Maybe course in the plan is decided, and a maybe again when it is taken out", async ({
  page,
}) => {
  await leaveMaybe(page, ["TBMI26"]);
  const me = student(page);
  await me.openCourses(`${PROGRAMME}&maybe=1`);
  await me.add("TBMI26");
  await me.expectPlan({ 8: ["TBMI26"] });
  await expect(page.getByRole("checkbox", { name: "Maybe" })).toBeChecked();
  await expect(me.row("TBMI26")).toContainText("In your plan");
  await me
    .row("TBMI26")
    .getByRole("button", { name: /^Remove/ })
    .click();
  await expect(page.getByRole("checkbox", { name: "Maybe 1" })).toBeChecked();
});

test("says what Maybe is for when there is nothing in it", async ({ page }) => {
  await student(page).openCourses(`${PROGRAMME}&maybe=1`);
  await expect(page.getByText("Courses you haven’t decided on")).toBeVisible();
  await page.getByRole("button", { name: "Show all courses" }).click();
  await expect(student(page).row("TDDD89")).toBeVisible();
});

test("a row pulled to the left is marked, a scroll or a short pull is not", async ({
  page,
}) => {
  await student(page).openCourses(PROGRAMME);
  const row = student(page).row("TSIT02");
  const pull = (x: number, y: number) =>
    row.locator(".row-code").evaluate(
      (target, [dx, dy]) => {
        const send = (type: string, step: number) =>
          target.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              clientX: 250 + dx * step,
              clientY: 300 + dy * step,
              isPrimary: true,
              pointerId: 7,
              pointerType: "touch",
            })
          );
        send("pointerdown", 0);
        for (const step of [0.25, 0.5, 0.75, 1]) {
          send("pointermove", step);
        }
        send("pointerup", 1);
      },
      [x, y]
    );
  await pull(-50, 0);
  await pull(-100, 200);
  await pull(120, 0);
  expect(await savedMaybe(page)).toEqual([]);
  await pull(-120, 8);
  await expect(row).toContainText("Maybe");
  await expect(row).not.toHaveAttribute("data-pull");
  await pull(-120, 0);
  await expect(row).not.toContainText("Maybe");
});

test("walks through the list a course was opened from, and back to its place", async ({
  page,
}) => {
  await student(page).openCourses(`${PROGRAMME}&term=8`);
  const ids = await shown(page);
  const at = 34;
  const row = student(page).row(ids[at]);
  await row.scrollIntoViewIfNeeded();
  const sheet = await openSheet(page, ids[at]);
  const place = await page.evaluate(() => window.scrollY);
  await sheet.getByRole("link", { name: "More about it" }).click();

  const bar = page.getByRole("navigation", {
    name: "In the list you came from",
  });
  await expect(bar).toContainText("Term 8");
  await expect(bar).toContainText(new RegExp(`${at + 1} of \\d+`));
  await bar
    .getByRole("link", { name: new RegExp(`^Next: ${ids[at + 1]}`) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/course/${ids[at + 1]}$`));
  await expect(bar).toContainText(new RegExp(`${at + 2} of \\d+`));
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(new RegExp(`/course/${ids[at + 2]}$`));

  await bar.getByRole("link", { name: /Term 8/ }).click();
  await expect(page).toHaveURL(/\/courses\?programme=6CDDD&term=8$/);
  await expect(row).toBeInViewport();
  expect(
    Math.abs((await page.evaluate(() => window.scrollY)) - place)
  ).toBeLessThan(8);
});

test("quick presses are all answered: on next, and on the plus of an empty plan", async ({
  page,
}) => {
  await student(page).openCourses(`${PROGRAMME}&term=8`);
  // Given once, so it goes in without a question
  const second = "TDDE34";
  expect((await shown(page))[1]).toBe(second);
  const add = student(page).row(second).locator(".row-add");
  await add.scrollIntoViewIfNeeded();
  const plus = await add.boundingBox();
  const press = async (box: typeof plus, count: number) => {
    const [x, y] = [(box?.x ?? 0) + 22, (box?.y ?? 0) + 22];
    for (let nth = 1; nth <= count; nth++) {
      if (isPhone(page)) {
        await page.touchscreen.tap(x, y);
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down({ clickCount: nth });
        await page.mouse.up({ clickCount: nth });
      }
      // Under the half second in which `useSinglePress` takes two presses for one. Much faster than this, a busy
      // computer is still changing the page, and Safari's engine follows the link by itself.
      await page.waitForTimeout(400);
    }
  };
  await press(plus, 1);
  await expect
    .poll(async () => (await student(page).savedPlan())[8])
    .toEqual([second]);
  await press(plus, 1);
  await expect
    .poll(async () => (await student(page).savedPlan())[8])
    .toEqual([]);

  const sheet = await openSheet(page, second);
  await sheet.getByRole("link", { name: "More about it" }).click();
  const bar = page.getByRole("navigation", {
    name: "In the list you came from",
  });
  await expect(bar).toContainText(/2 of \d+/);
  await press(await bar.locator('[data-way="next"]').boundingBox(), 3);
  await expect(bar).toContainText(/5 of \d+/);
});

test("walks through a programme's courses, and through the plan", async ({
  context,
  page,
}) => {
  await page.goto("/programme/6CDDD");
  await page.locator('.names a[href^="/course/"]').first().click();
  const bar = page.getByRole("navigation", {
    name: "In the list you came from",
  });
  await expect(bar).toContainText("Computer Science and Engineering");
  await expect(bar).toContainText(/1 of \d{3}/);

  await leavePlan(
    context,
    planOf(allCourses, { 7: ["TDDE01"], 8: ["TSBK07"] })
  );
  await student(page).openPlan();
  const sheet = await student(page).openInPlan("TDDE01", 7);
  await sheet.getByRole("link", { name: "More about it" }).click();
  await expect(bar).toContainText("Your plan");
  await expect(bar).toContainText("1 of 2");
});

test("a course's scheduled hours stand in its sheet, and can order the list", async ({
  page,
}) => {
  await student(page).openCourses(`${PROGRAMME}&sort=hours`);
  await expect(page.getByText(/^\d+ hours scheduled$/).first()).toBeVisible();
  const [first] = await shown(page);
  const hours = allCourses.find(({ id }) => id === first)?.hours;
  const sheet = await openSheet(page, first);
  await expect(sheet).toContainText(
    `${hours?.scheduled} scheduled, ${hours?.self} on your own`
  );
});

test("the arrow keys go through the hits of the search sheet", async ({
  page,
}) => {
  await page.goto("/about");
  const sheet = page.getByRole("dialog", { name: "Find a course" });
  // The page can't hear the keys before its script has started
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  const field = sheet.getByRole("searchbox", { name: "Search courses" });
  await field.fill("machine");
  await expect(sheet.locator(".row-link").nth(1)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(sheet.locator(".row-link").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(sheet.locator(".row-link").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();
});
