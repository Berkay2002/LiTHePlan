import { expect, test } from "@playwright/test";
import { allCourses } from "./helpers/courses";
import { leavePlan, planOf, student } from "./helpers/student";

const PAGES = [
  "/",
  "/courses",
  "/courses?programme=6CDDD",
  "/courses/all",
  "/course/TSBK07",
  "/compare",
  "/compare/TDDE01-TBMI26",
  "/programme/6CDDD",
  "/profile/edit",
  "/profile/6CDDD_7-TDDE01_8-TSBK07",
  "/about",
  "/login",
  "/signup",
  "/privacy",
  "/terms",
  "/no-such-page",
];

for (const path of PAGES) {
  test(`${path} is whole`, async ({ page }) => {
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    page.on("response", (response) => {
      if (
        response.status() >= 400 &&
        response.request().resourceType() !== "document"
      ) {
        faults.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveTitle(/LiTHePlan|LiU/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const { margin, overflow } = await page.evaluate(() => ({
      // Zero when a component's own CSS is loaded before globals.css: then Tailwind's reset wins over everything.
      margin: Number.parseFloat(
        getComputedStyle(document.querySelector(".wrap") ?? document.body)
          .paddingInlineStart
      ),
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    }));
    expect(margin).toBeGreaterThan(0);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(faults).toEqual([]);
  });
}

test("an address with a broken percent sign is a 404 like any other", async ({
  request,
}) => {
  const answer = await request.get("/course/%E0%A4%A");
  expect(answer.status()).toBe(404);
  expect(await answer.text()).toContain("This page doesn’t exist");
});

test("a letter leads to its courses in the plain list", async ({ page }) => {
  await page.goto("/courses/all");
  await page
    .getByRole("navigation", { name: "First letter" })
    .getByRole("link", { name: "S" })
    .click();
  await expect(
    page.getByRole("link", { name: /^Scientific Computing/ })
  ).toBeInViewport();
});

test("addresses of the old site lead on", async ({ page }) => {
  for (const [from, to] of [
    ["/course", /\/courses$/],
    ["/profile", /\/profile\/edit$/],
    ["/?search=grafik", /\/courses\?.*q=grafik/],
    ["/?huvudomraden=Datateknik", /\/courses\?.*area=Datateknik/],
    ["/?programme=6CDDD&term=8", /\/courses\?programme=6CDDD&term=8$/],
    ["/?all=1", /\/courses\?all=1$/],
    ["/?q=C%2B%2B", /\/courses\?q=C%2B%2B$/],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
});

test("light or dark as chosen on the old site", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("the course list is only fetched where it is needed, and once", async ({
  browser,
  page,
}) => {
  const count = async (one: typeof page, path: string) => {
    let requests = 0;
    const hear = (request: { url: () => string }) => {
      requests += request.url().endsWith("/courses.json") ? 1 : 0;
    };
    one.on("request", hear);
    await one.goto(path);
    await one.waitForLoadState("networkidle");
    one.off("request", hear);
    return requests;
  };
  for (const path of ["/", "/about", "/course/TSBK07", "/programme/6CDDD"]) {
    expect(await count(page, path), path).toBe(0);
  }
  for (const path of ["/courses", "/profile/edit"]) {
    expect(await count(page, path), path).toBe(1);
  }

  // With courses in the plan its facts have to be today's, wherever it is counted
  const withPlan = await browser.newContext();
  await leavePlan(withPlan, planOf(allCourses, { 7: ["TDDE01"] }));
  const other = await withPlan.newPage();
  expect(await count(other, "/")).toBe(0);
  expect(await count(other, "/course/TSBK07")).toBe(1);
  await withPlan.close();
});

for (const viewport of [undefined, { height: 390, width: 844 }]) {
  test(`nothing lies over the first screen's button${viewport ? " on a phone lying down" : ""}`, async ({
    page,
  }) => {
    if (viewport) {
      await page.setViewportSize(viewport);
    }
    await page.goto("/");
    // While the courses fly in, when one of them once covered the whole screen
    await page.waitForTimeout(700);
    await page
      .getByRole("link", { name: "Choose your programme" })
      .first()
      .click({ timeout: 3000 });
    await expect(page.getByRole("dialog")).toBeVisible();
  });
}

test("the start page opens the planner with a programme", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: "Choose your programme" })
    .first()
    .click();
  await student(page).chooseProgramme("Computer Science and Engineering");
  await expect(page).toHaveURL(/\/courses\?programme=6CDDD$/);
});

test("the programme is chosen from a sheet that never lies half over the plan", async ({
  page,
}) => {
  await page.goto("/profile/edit?demo=half");
  const field = page.getByRole("combobox", { name: "Your programme" });
  const list = page.getByRole("listbox");
  await field.click();
  await expect(list).toBeVisible();
  await page.getByRole("button", { exact: true, name: "Close" }).click();
  await expect(list).toBeHidden();
  await field.click();
  await page
    .getByRole("option", {
      exact: true,
      name: "Industrial Engineering and Management",
    })
    .click();
  await expect(list).toBeHidden();
  await expect(field).toHaveText("Industrial Engineering and Management");
});

test("a phone's menu finds a course", async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/about");
  await page.getByRole("button", { exact: true, name: "Menu" }).click();
  await page.getByRole("button", { name: "Find a course" }).click();
  const field = page.getByRole("searchbox", { name: "Search courses" });
  await expect(field).toBeFocused();
  await field.fill("tsbk07");
  await page.getByRole("link", { name: "Computer Graphics" }).click();
  await expect(page).toHaveURL(/\/course\/TSBK07$/);
});

test("the theme button leads back to the device's own", async ({ page }) => {
  await page.setViewportSize({ height: 768, width: 1024 });
  await page.goto("/about");
  const button = page.getByRole("button", {
    name: "Switch between light and dark",
  });
  const html = page.locator("html");
  await button.click();
  await expect(html).toHaveClass(/dark/);
  await button.click();
  await expect(html).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveClass(/dark/);
});

test("the page for a wrong address counts the courses its links show", async ({
  page,
}) => {
  for (const term of [7, 9]) {
    await page.goto("/nope");
    const link = page.getByRole("link", {
      name: new RegExp(`courses in term ${term}`),
    });
    const count = await link.locator(".state-count").innerText();
    await link.click();
    await expect(page.locator(".list-count")).toHaveText(
      new RegExp(`^${count}\\s*courses`)
    );
  }
});
