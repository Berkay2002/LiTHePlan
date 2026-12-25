import { expect, type Page, test } from "@playwright/test";
import { isComputer, student } from "./helpers/student";

const count = (page: Page) => page.locator(".list-count");

test("one letter isn't a search, and the page says so", async ({ page }) => {
  const me = student(page);
  await me.openCourses("?programme=6CDDD");
  await expect(count(page)).toHaveText(/^\d+ courses$/);
  const all = await count(page).innerText();
  for (const text of ["å", "("]) {
    await me.search(text);
    await expect(count(page)).toHaveText("Write at least two letters");
    await expect(page.locator(".results .row-link").first()).toBeVisible();
    await expect(page.getByText("outside your programme")).toHaveCount(0);
  }
  await me.search("");
  await expect(count(page)).toHaveText(all.replace(/\s+/g, " "));
});

test("forgives a wrong letter, and says what it searched for instead", async ({
  page,
}) => {
  const me = student(page);
  await me.openCourses("?programme=6CDDD");
  await expect(count(page)).toHaveText(/^\d+ courses$/);
  const all = await count(page).locator("b").innerText();
  await me.search("machine learning");
  await expect(count(page)).toHaveText(/^\d+ courses for “machine learning”$/);
  // The number comes a moment after the words.
  await expect(count(page)).not.toContainText(all);
  const right = await count(page).innerText();
  await me.search("machne learning");
  await expect(count(page)).toHaveText(
    `${right.replace(/\s+/g, " ")}, as nothing has “machne learning”`
  );
  await expect(me.row("TDDE01")).toBeVisible();
  // The address keeps what was typed.
  await expect(page).toHaveURL(/q=machne(\+|%20)learning/);

  await me.search("zzzzzzz");
  await expect(count(page)).toHaveText("0 courses for “zzzzzzz”");
  await expect(count(page)).toBeVisible();
  await expect(page.getByText("No course has “zzzzzzz”")).toBeVisible();
});

test("nothing moves under the search while somebody types, also when a word is wrong", async ({
  page,
}) => {
  const sizes = isComputer(page)
    ? [
        [1024, 1100],
        [1440, 1200],
      ]
    : [
        [390, 844],
        [768, 1024],
      ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ height, width });
    // The longest name of them all
    await student(page).openCourses("?programme=6CMJU&all=1");
    await expect(count(page)).toHaveText(/^\d+ courses$/);
    await expect(page.locator(".results .rows")).toBeVisible();
    const field = page.locator("#search");
    const measure = () =>
      page.evaluate(() => {
        const box = (selector: string) =>
          document.querySelector(selector)?.getBoundingClientRect();
        return {
          name: box(".list-head h2")?.height,
          end: Math.round(
            (box(".list-head")?.bottom ?? 0) - (box("#courses")?.top ?? 0)
          ),
        };
      });
    const untouched = await measure();
    await field.focus();
    await field.pressSequentially("m");
    const before = await measure();
    if (isComputer(page)) {
      expect(before).toEqual(untouched);
    }
    for (const letter of "achine lerning") {
      await field.press(letter === " " ? "Space" : letter);
      expect(await measure(), `${width}: ${letter}`).toEqual(before);
    }
    await expect(count(page)).toContainText("as nothing has “machine lerning”");
    expect(await measure()).toEqual(before);
  }
});

test("a search in a low window shows its answer while it is typed", async ({
  page,
}) => {
  const me = student(page);
  const windows = isComputer(page)
    ? [
        [1366, 650],
        [1536, 730],
        [1440, 900],
        [1280, 600],
      ]
    : [
        [390, 664],
        [844, 390],
      ];
  for (const [width, height] of windows) {
    await page.setViewportSize({ height, width });
    await me.openCourses("?programme=6CDDD");
    await expect(count(page)).toHaveText(/^\d+ courses$/);
    await page.locator("#search").click();
    await page.keyboard.type("machine", { delay: 60 });
    await expect(count(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".results .row").first()).toBeInViewport({
      ratio: 1,
    });
    await expect(page.locator("#search")).toBeFocused();
    await expect(page.locator("#search")).toHaveValue("machine");
    await page.waitForTimeout(500);

    // From here on the page stands still.
    const top = await page.evaluate(() => scrollY);
    await page.keyboard.type(" zzzz", { delay: 60 });
    await expect(count(page)).toHaveText("0 courses for “machine zzzz”");
    await expect(count(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByText("No course has “machine zzzz”")).toBeInViewport(
      { ratio: 1 }
    );
    expect(await page.evaluate(() => scrollY)).toBe(top);
  }
});

test("a course found in a low window: Back leads to the same place in the list", async ({
  page,
}) => {
  if (isComputer(page)) {
    await page.setViewportSize({ height: 650, width: 1366 });
  }
  await student(page).openCourses("?programme=6CDDD");
  await page.locator("#search").click();
  await page.keyboard.type("machine", { delay: 60 });
  const row = page.locator(".results .row-link").nth(1);
  await expect(row).toBeInViewport();
  await page.waitForTimeout(600);
  const top = await page.evaluate(() => scrollY);
  await row.click();
  await page.getByRole("link", { name: "More about it" }).click();
  await expect(page).toHaveURL(/\/course\//);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/q=machine/);
  await expect(count(page)).toContainText("for “machine”");
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThanOrEqual(top - 2);
  expect(await page.evaluate(() => scrollY)).toBeLessThanOrEqual(top + 2);

  // An address with a search in it doesn't move the page by itself.
  await page.goto("/courses?programme=6CDDD&q=machine");
  await expect(count(page)).toContainText("for “machine”");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(10);
});

test("a row keeps its clash figure when the course is added", async ({
  page,
}) => {
  const me = student(page);
  await me.openCourses("?programme=6CDDD");
  await me.findAndAdd("TDDE01", 7);
  await me.search("TDDD12");
  if (isComputer(page)) {
    await page.getByRole("button", { exact: true, name: "Term 7" }).click();
  }
  const figure = me.row("TDDD12").locator(".figure");
  if (isComputer(page)) {
    await expect(figure.locator(".figure-clash")).toHaveCount(1);
  }
  await me.add("TDDD12");
  if (await me.whenQuestion("TDDD12").isVisible()) {
    await me.chooseTerm("TDDD12", 7);
  }
  await me.expectPlan({ 7: ["TDDD12", "TDDE01"] });
  await expect(me.row("TDDD12")).toContainText("Clashes with TDDE01");
  await expect(figure.locator(".figure-clash")).toHaveCount(1);
  // The one it clashes with says the same.
  await me.search("TDDE01");
  await expect(me.row("TDDE01").locator(".figure-clash")).toHaveCount(1);
});

test("a specialisation has the same number of courses here as on the programme's page, the compulsory first", async ({
  page,
}, { project }) => {
  await page.goto("/programme/6CMJU");
  if (project.name === "phone") {
    await page.getByRole("combobox", { name: /specialisations/ }).click();
    await page
      .getByRole("option", { name: "Computer Games Programming" })
      .click();
  } else {
    await page
      .getByRole("group", { name: /specialisations/ })
      .getByText("Computer Games Programming", { exact: true })
      .click();
  }
  const promised = await page.locator(".degree-aside b").innerText();
  await page.getByRole("link", { name: "Plan with these courses" }).click();
  await expect(count(page)).toHaveText(promised);
  const rows = await page.locator(".results .row").allInnerTexts();
  const isMust = rows.map((text) => text.includes("Compulsory"));
  expect(isMust.filter(Boolean).length).toBeGreaterThan(1);
  expect(isMust).toEqual([...isMust].sort((a, b) => Number(b) - Number(a)));
  expect(rows.join()).toContain("TDDD89");
});

test("the search on other pages forgives and explains too", async ({
  page,
}) => {
  await page.goto("/compare/TDDE01");
  await page.getByRole("button", { name: /^Add a course/ }).click();
  const finder = page.getByRole("dialog", { name: "Compare with" });
  const field = finder.getByRole("searchbox");
  await field.fill("å");
  await expect(finder.getByText("Write at least two letters")).toBeVisible();
  await expect(finder.locator(".row-link")).toHaveCount(0);
  await field.fill("Datorgraffik");
  await expect(
    finder.getByText(
      "These are for “datorgrafik”, as nothing has “Datorgraffik”"
    )
  ).toBeVisible();
  await expect(finder.locator('a[href="/course/TSBK07"]')).toBeVisible();
});

test("the button to choose a programme is read as it stands", async ({
  page,
}) => {
  await student(page).openCourses("?all=1");
  await page.getByRole("button", { name: "Choose your programme" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a programme has the same name in the planner, on My plan and in a comparison", async ({
  page,
}) => {
  const name = "Energy – Environment – Management";
  const me = student(page);
  await me.openCourses("?programme=6CEMM");
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await me.followToPlan();
  await expect(
    page.getByRole("combobox", { name: "Your programme" })
  ).toContainText(name);
  await page.goto("/compare/TNM096-TDDC17");
  await expect(page.getByText(/\p{L} - \p{L}/u)).toHaveCount(0);
});

test.describe("on a computer", () => {
  test("the list of a field in the right half stays inside the page's margin", async ({
    page,
  }) => {
    for (const width of [1024, 1440, 1920]) {
      await page.setViewportSize({ height: 900, width });
      await student(page).openCourses("?programme=6CDDD");
      const sort = page.getByRole("combobox", { name: "Sort" });
      await sort.click();
      const right = async (selector: string) => {
        const box = await page.locator(selector).boundingBox();
        return (box?.x ?? 0) + (box?.width ?? 0);
      };
      await expect(page.locator(".select-popup")).toBeVisible();
      expect(await right(".select-popup")).toBeLessThanOrEqual(
        (await right(".list-head")) + 1
      );
    }
  });

  test("a code in the plan is never smaller with larger text", async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await student(page).openCourses("?demo=half");
    const sizes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".strip .piece-code")]
          .filter((code) => code.offsetParent)
          .map((code) => Number.parseFloat(getComputedStyle(code).fontSize))
      );
    await expect.poll(sizes).not.toEqual([]);
    const normal = Math.min(...(await sizes()));
    expect(normal).toBeGreaterThanOrEqual(17);
    for (const size of ["125%", "150%", "200%"]) {
      await page.addStyleTag({ content: `html { font-size: ${size} }` });
      await page.waitForTimeout(200);
      // Without room for the codes the plan is the small one, as on a phone.
      expect(Math.min(...(await sizes())), size).toBeGreaterThanOrEqual(normal);
      await expect(
        page.locator(".strip-plan, .strip-small").filter({ visible: true })
      ).toHaveCount(1);
    }
  });
});

test("nothing in the plan moves by itself with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await student(page).openCourses("?programme=6CDDD&demo=half");
  const moved = await page.evaluate(async () => {
    const names = new Set<string>();
    for (let step = 0; step < 40; step++) {
      scrollTo(0, step * 30);
      await new Promise(requestAnimationFrame);
      for (const animation of document.getAnimations()) {
        const { target } = animation.effect as KeyframeEffect;
        // This one only waits, and then shows the words "Reading your plan"
        if ((animation as CSSAnimation).animationName !== "reading") {
          names.add((target as Element).className);
        }
      }
    }
    return [...names];
  });
  expect(moved).toEqual([]);
});

test("a phone lying down has the phone's low row at the top", async ({
  page,
}) => {
  for (const [width, height] of [
    [844, 390],
    [932, 430],
    [390, 844],
  ]) {
    await page.setViewportSize({ height, width });
    await student(page).openCourses("?programme=6CDDD&demo=half");
    await page.evaluate(() => scrollTo(0, 1200));
    const stays = () =>
      page.evaluate(() =>
        Math.round(
          document.querySelector(".strip-row")?.getBoundingClientRect()
            .bottom ?? 0
        )
      );
    await expect.poll(stays, `${width}x${height}`).toBe(56);
  }
  expect(isComputer(page)).toBe(false);
});

test("a word that most programmes have in their name still shows courses first", async ({
  page,
}) => {
  await student(page).openCourses("?all=1");
  await student(page).search("eng");
  const named = page.locator(".list-programmes .text-link");
  await expect(named).toHaveCount(4);
  await expect(page.locator(".left-out-list")).toHaveCount(0);
  await page.getByRole("button", { name: /^\d+ more programmes$/ }).click();
  expect(await named.count()).toBeGreaterThan(10);
  await page.getByRole("button", { name: "Show fewer programmes" }).click();
  await expect(named).toHaveCount(4);
});

test("a chosen specialisation can be read whole on a computer", async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await student(page).openCourses("?programme=6CIII");
  await page.getByRole("combobox", { name: "Specialisation" }).click();
  await expect(page.getByText("Master profiles")).toBeVisible();
  await page
    .getByRole("option", { name: "Biological Resources and Sustainability" })
    .click();
  const isWhole = await page
    .locator(".is-chosen .select-value")
    .evaluate((name) => name.scrollWidth <= name.clientWidth);
  expect(isWhole).toBe(true);
});

test("the count says how many still fit when the plan has changed", async ({
  page,
}) => {
  const me = student(page);
  await me.openCourses("?programme=6CMJU&term=7&period=2&block=2&fits=1");
  const [all] = ((await count(page).textContent()) ?? "").match(/\d+/) ?? [];
  await expect(count(page)).toHaveText(`${all} courses fit`);
  await me.add("TDDE02");
  // TEAE01 can be taken in another place too
  await expect(count(page)).toHaveText(`1 of ${all} courses still fits`);
  const box = page.getByRole("checkbox", { name: "Fits my plan" }).first();
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(count(page)).toHaveText("1 course fits");
});
