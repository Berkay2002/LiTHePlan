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
  await expect(page.getByText("No course has “zzzzzzz”")).toBeVisible();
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
        names.add((target as Element).className);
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
