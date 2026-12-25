import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/?programme=6CDDD",
  "/course/TSBK07",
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

test("addresses of the old site lead on", async ({ page }) => {
  for (const [from, to] of [
    ["/course", /3\d{3}\/$/],
    ["/profile", /\/profile\/edit$/],
    ["/?search=grafik", /[?&]q=grafik/],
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
