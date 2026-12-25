import { readdirSync, readFileSync } from "node:fs";
import { expect, type Locator, test } from "@playwright/test";
import {
  allCourses,
  coursesAt,
  programmeName,
  removedCourses,
} from "./helpers/courses";
import { isComputer, leavePlan, planOf, student } from "./helpers/student";

const COMPUTER_SCIENCE = "6CDDD";

test.beforeEach(({ page }) => {
  // A page that throws has failed, even if the test would not have noticed.
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("finds a course by programme and place, and adds it", async ({ page }) => {
  const me = student(page);
  const place = { block: 4, period: 1, term: 8 } as const;
  const expected = coursesAt(COMPUTER_SCIENCE, place);

  await me.openCourses();
  await me.chooseProgramme(programmeName(COMPUTER_SCIENCE));
  await me.filterByPlace(place);

  const codes = page.locator('main li a[href^="/course/"]');
  await expect(codes).toHaveCount(expected.length);
  expect(
    await codes.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")?.split("/").pop()).sort()
    )
  ).toEqual([...expected].sort());

  await me.add("TSBK07");
  await me.expectPlan({ 7: [], 8: ["TSBK07"], 9: [] });
});

test("search finds a course by code, English and Swedish name", async ({
  page,
}) => {
  const me = student(page);
  const course = allCourses.find(({ id }) => id === "TSBK07");
  await me.openCourses();
  for (const text of ["tsbk07", "TSBK 07", course?.name, course?.nameSv]) {
    await me.search(text ?? "");
    await expect(me.row("TSBK07")).toBeVisible();
  }
  await me.search("zzzz");
  await expect(page.locator('main li a[href^="/course/"]')).toHaveCount(0);
});

test("a course given in two terms asks which one", async ({ page }) => {
  const me = student(page);
  await me.openCourses();
  await me.search("TDDE01");
  await me.add("TDDE01");
  await me.chooseTerm("TDDE01", 9);
  await me.expectPlan({ 7: [], 9: ["TDDE01"] });
});

test("two courses in the same block clash: said in the list and in the plan", async ({
  page,
}) => {
  // Both are given in term 8 only, and both use period 1, block 4.
  const me = student(page);
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  await me.search("TSKS36");
  await expect(me.row("TSKS36")).toContainText("Clashes with TSBK07");

  await me.findAndAdd("TSKS36", 8);
  await me.openPlan();
  await me.expectShown({ 8: ["TSBK07", "TSKS36"] });
  await expect(page.getByRole("main")).toContainText(
    "TSBK07 and TSKS36 use period 1, block 4."
  );
});

test("what the student aims at stays where it is after a solved clash", async ({
  page,
}) => {
  await page.goto("/profile/edit?demo=half");
  const visible = { visible: true };
  await page
    .getByRole("button", { name: "Move TDDD04 to term 9" })
    .filter(visible)
    .first()
    .click();
  await expect(page.getByText("TDDD04 moved to term 9")).toBeVisible();
  const course = page.locator("[data-piece=TDDE01]").filter(visible).first();
  await course.hover();
  await page.waitForTimeout(400);
  // As long as a hand holds a button: the plan must not slide away under it.
  await course.click({ delay: 150 });
  await expect(page.getByRole("dialog")).toBeVisible();
});

/** A double click, or two quick taps, where the target stands before the first one. */
const pressTwice = async (target: Locator) => {
  const page = target.page();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) {
    throw new Error("Nothing to press");
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (isComputer(page)) {
    await page.mouse.dblclick(x, y, { delay: 30 });
  } else {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  }
};

test("a double press on Add or Maybe doesn't take it back", async ({
  page,
}) => {
  const me = student(page);
  // Given in one term only, so it goes in without a question
  await me.openCourses("?q=TSBK07");
  await pressTwice(me.row("TSBK07").locator(".row-add"));
  await page.waitForTimeout(600);
  await me.expectPlan({ 7: [], 8: ["TSBK07"], 9: [] });

  await page.goto("/course/TBMI26");
  const visible = { visible: true };
  await pressTwice(
    page.getByRole("button", { name: /^Add/ }).filter(visible).first()
  );
  await page.waitForTimeout(600);
  await me.expectPlan({ 7: [], 8: ["TSBK07", "TBMI26"], 9: [] });

  await page.goto("/course/TDDE01");
  const maybe = page.getByRole("button", { name: /Maybe/ }).filter(visible);
  await pressTwice(maybe.first());
  await page.waitForTimeout(600);
  await expect(maybe.first()).toHaveAttribute("aria-pressed", "true");
});

test("the second half of a double click presses nothing else", async ({
  page,
}) => {
  const visible = { visible: true };
  await page.goto("/profile/edit?demo=half");
  const way = page.getByRole("button", { name: "Move TDDD04 to term 9" });
  await expect(way.filter(visible).first()).toBeVisible();
  await pressTwice(way.filter(visible).first());
  await expect(page.getByText("TDDD04 moved to term 9")).toBeVisible();
  await expect(page).toHaveURL(/\/profile\/edit/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The sheet comes up under the finger, with "Move to term 9" in it.
  await pressTwice(page.locator("[data-piece=TDDE01]").filter(visible).first());
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("TDDE01 moved")).toHaveCount(0);

  // The message steps aside for the sheet, and its way back returns.
  await expect(page.locator(".toast")).not.toBeInViewport();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(way.filter(visible).first()).toBeVisible();
});

test("a link pressed right after typing", async ({ page }) => {
  const me = student(page);
  // The site writes the search into the address a moment later; that must not swallow the press. A slow answer
  // makes sure that the moment comes while the browser is on its way.
  await page.route(/\/profile\/edit\?_rsc/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue().catch(() => undefined);
  });
  for (const pause of [0, 100, 200]) {
    await me.openCourses();
    await me.search("TSBK07");
    await page.waitForTimeout(pause);
    await me.followToPlan();
    await expect(
      page.getByRole("heading", { level: 1, name: "My plan" })
    ).toBeVisible();
  }
});

test("every letter stays while a part of the page still loads", async ({
  page,
}) => {
  await page.goto("/courses");
  await page.waitForLoadState("networkidle");
  // On a phone the menu's script comes two seconds after the page.
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => undefined);
  });
  await page.waitForTimeout(1700);
  const field = page.locator("#search");
  await field.click();
  await page.keyboard.type("TSBK07", { delay: 120 });
  await expect(field).toHaveValue("TSBK07");
});

test("a saved plan never looks lost while the scripts are on their way", async ({
  context,
  page,
}) => {
  await leavePlan(context, planOf(allCourses, { 7: ["TDDE01"], 8: [], 9: [] }));
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await released;
    await route.continue().catch(() => undefined);
  });
  const sums = page.locator(".strip-small-sum, .strip-sum");
  await page.goto("/courses", { waitUntil: "commit" });
  await expect(page.locator(".strip")).toBeVisible();
  await expect(sums.filter({ visible: true })).toHaveCount(0);

  await page.goto("/course/TDDE01", { waitUntil: "commit" });
  await expect(page.locator(".way-head").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add to term/ })).toHaveCount(
    0
  );
  release();
  await expect(
    page.getByRole("button", { name: "Remove from term 7" })
  ).toBeVisible();
  await page.goto("/courses");
  await expect(sums.filter({ visible: true }).first()).toContainText("6");
});

test("courses that exclude each other: keep the old one, or take the new one", async ({
  page,
}) => {
  // Only TANA24's page names TANA21, so this also tries the way back.
  const me = student(page);
  await me.openCourses();
  await me.findAndAdd("TANA24", 7);
  await me.search("TANA21");
  await me.add("TANA21");
  const question = page.getByRole("dialog", {
    name: "TANA21 or TANA24, not both",
  });
  await question.getByRole("button", { name: "Keep TANA24" }).click();
  await expect(question).toBeHidden();
  await me.expectPlan({ 7: ["TANA24"], 9: [] });

  await me.add("TANA21");
  await question.getByRole("button", { name: "Take TANA21 instead" }).click();
  await me.chooseTerm("TANA21", 9);
  await me.expectPlan({ 7: [], 9: ["TANA21"] });

  await me.undo();
  await me.expectPlan({ 7: ["TANA24"], 9: [] });
});

test("a course that can't count together with two others says so of both", async ({
  context,
  page,
}) => {
  const me = student(page);
  await leavePlan(
    context,
    planOf(allCourses, { 7: ["TDDE01"], 9: ["TDDE15"] })
  );
  await me.openCourses();
  await me.search("TNM108");
  await me.add("TNM108");
  await page
    .getByRole("dialog", {
      name: "TNM108 can’t count together with TDDE01 or TDDE15",
    })
    .getByRole("button", { name: "Keep TDDE01 and TDDE15" })
    .click();
  await me.expectPlan({ 7: ["TDDE01"], 9: ["TDDE15"] });
});

test("two courses that can't count together count once, and the plan says which", async ({
  context,
  page,
}) => {
  await leavePlan(
    context,
    planOf(allCourses, { 7: ["TANA21"], 9: ["TANA24"] })
  );
  await student(page).openPlan();
  const main = page.getByRole("main");
  const sum = main.locator(".sum-total");
  await expect(sum).toHaveText("6 of 90 hp");
  await expect(main).toContainText(
    "Only one of TANA21 and TANA24 counts in a degree. The sums here count TANA21."
  );
  await main.getByRole("button", { name: "Remove TANA21" }).click();
  await expect(sum).toHaveText("6 of 90 hp");
  await expect(main).not.toContainText("Only one of");
});

test("a term only master's students have is offered to nobody else", async ({
  context,
  page,
}) => {
  const me = student(page);
  await leavePlan(context, planOf(allCourses, { 7: ["TDDD04", "TDTS08"] }));
  await me.openPlan();
  const move = (code: string) =>
    page
      .getByRole("button", { name: `Move ${code} to term 9` })
      .filter({ visible: true });
  await expect(move("TDDD04")).toHaveCount(1);
  await expect(move("TDTS08")).toHaveCount(0);

  // TMPP02 has a term 9 too, but not for engineers, so there is no term to ask about.
  await me.openCourses();
  await me.search("TMPP02");
  await me.add("TMPP02");
  await me.expectPlan({ 7: ["TDDD04", "TDTS08", "TMPP02"], 9: [] });
});

test("being offline is said where every message stands, and can be closed", async ({
  context,
  page,
}) => {
  await student(page).openPlan();
  await context.setOffline(true);
  const message = page.locator(".toast[data-open]");
  await expect(message).toContainText("You’re offline.");
  await expect
    .poll(async () => (await message.boundingBox())?.y)
    .toBeCloseTo(0);
  const height = (await message.boundingBox())?.height ?? 0;
  expect(height).toBeLessThanOrEqual(isComputer(page) ? 64 : 56);
  await page.getByRole("button", { name: "Close the message" }).click();
  await expect(message).toHaveCount(0);
});

test("moves, removes, undoes, and keeps it all after a reload", async ({
  context,
  page,
}) => {
  const me = student(page);
  await leavePlan(
    context,
    planOf(allCourses, { 7: ["TDDE01", "TDDD04"], 8: ["TSBK07"] })
  );
  await me.openPlan();

  const sheet = await me.openInPlan("TDDE01", 7);
  await sheet.getByRole("button", { name: /^Move to term 9/ }).click();
  await me.expectPlan({ 7: ["TDDD04"], 9: ["TDDE01"] });

  await (await me.openInPlan("TSBK07", 8))
    .getByRole("button", { name: "Remove from the plan" })
    .click();
  await me.expectPlan({ 8: [] });
  await me.undo();
  await me.expectPlan({ 7: ["TDDD04"], 8: ["TSBK07"], 9: ["TDDE01"] });

  await page.reload();
  await me.expectShown({ 7: ["TDDD04"], 8: ["TSBK07"], 9: ["TDDE01"] });
  await me.expectPlan({ 7: ["TDDD04"], 8: ["TSBK07"], 9: ["TDDE01"] });
});

test("empties the plan, and gets it back", async ({ context, page }) => {
  const me = student(page);
  await leavePlan(context, planOf(allCourses, { 8: ["TSBK07", "TDDD20"] }));
  await me.openPlan();
  await page.getByRole("button", { name: "Empty the plan" }).click();
  await me.expectPlan({ 7: [], 8: [], 9: [] });
  await me.undo();
  await me.expectPlan({ 8: ["TDDD20", "TSBK07"] });
});

test("a plan changed in one tab shows in the other", async ({
  context,
  page,
}) => {
  const me = student(page);
  await me.openPlan();
  const other = await context.newPage();
  const alsoMe = student(other);
  await alsoMe.openCourses();
  await alsoMe.findAndAdd("TSBK07", 8);
  await me.expectShown({ 8: ["TSBK07"] });
});

test("works on when the browser refuses to save, and says so", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  const me = student(page);
  await me.openCourses();
  await me.search("TSBK07");
  await me.add("TSBK07");
  await expect(
    me.row("TSBK07").getByRole("button", { name: /^Remove TSBK07/ })
  ).toBeVisible();
  await me.followToPlan();
  await expect(page.getByRole("main")).toContainText(
    /doesn.t let the page save/
  );
});

test("a plan that can't be read is kept aside, not overwritten", async ({
  context,
  page,
}) => {
  await leavePlan(context, "{broken");
  const me = student(page);
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("student_profile_unreadable")
    )
  ).toBe("{broken");
});

test("a master's programme counts its terms from 1", async ({ page }) => {
  const me = student(page);
  await me.openCourses();
  await me.chooseProgramme("Computer Science", "master");
  await me.search("TDDE01");
  await me.add("TDDE01");
  await me
    .whenQuestion("TDDE01")
    .getByRole("button", { name: /^Add to term 3/ })
    .click();
  // Kept as term 9, like every plan before it, and called term 3 on the page.
  await me.expectPlan({ 7: [], 9: ["TDDE01"] });
  await me.followToPlan();
  await me.expectShown({ 3: ["TDDE01"] });
});

test("adds a course from its own page", async ({ page }) => {
  const me = student(page);
  await page.goto("/course/TSBK07");
  await page.getByRole("button", { name: /^Add/ }).first().click();
  await me.expectPlan({ 8: ["TSBK07"] });
});

test("a course that is no longer given stays in the plan and says why", async ({
  context,
  page,
}) => {
  const gone = removedCourses.find(({ replacedBy }) => replacedBy);
  const plan = JSON.parse(planOf(allCourses, { 7: ["TDDE01"] }));
  plan.terms[7].push({ ...plan.terms[7][0], id: gone?.code });
  await leavePlan(context, JSON.stringify(plan));
  const me = student(page);
  await me.openPlan();
  await expect(page.getByRole("main")).toContainText(gone?.reason ?? "");
  await expect(
    page.getByRole("link", { name: `See ${gone?.replacedBy}` })
  ).toBeVisible();
  await me.expectPlan({ 7: ["TDDE01", gone?.code].sort() });
});

test.describe("plans that earlier versions saved", () => {
  const folder = "tests/fixtures/saved-plans";
  for (const file of readdirSync(folder).sort()) {
    test(file.replace(".json", ""), async ({ context, page }) => {
      const text = readFileSync(`${folder}/${file}`, "utf8");
      const saved: Record<string, { id: string }[]> = JSON.parse(text).terms;
      const codes = (term: number) => saved[term].map(({ id }) => id);
      const terms = { 7: codes(7), 8: codes(8), 9: codes(9) };
      const me = student(page);
      await leavePlan(context, text);
      await me.openPlan();
      await me.expectShown(terms);

      // Then it is an ordinary plan: something can be added, and nothing old is lost.
      await me.openCourses();
      await me.findAndAdd("TDDD20", 8);
      await me.openPlan();
      await me.expectShown({ ...terms, 8: [...terms[8], "TDDD20"] });
    });
  }
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the planner still lists courses with working links", async ({
    page,
  }) => {
    await page.goto("/courses");
    await expect(
      page.locator('main li a[href^="/course/"]').first()
    ).toBeVisible();
  });

  test("my plan shows nothing that can't be used", async ({ page }) => {
    await page.goto("/profile/edit");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "My plan" })).toBeVisible();
    await expect(main.getByRole("combobox")).toHaveCount(0);
    await expect(main.getByRole("button")).toHaveCount(0);
  });
});
