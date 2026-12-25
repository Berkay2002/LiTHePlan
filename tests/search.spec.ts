import { type APIRequestContext, expect, test } from "@playwright/test";

/** What a search engine gets: the pages as they are sent, before any script has run. */
interface Page {
  canonical: string;
  description: string;
  html: string;
  links: string[];
  path: string;
  robots: string;
  status: number;
  title: string;
}

const AT_ONCE = 12;
const ORIGIN = /^https?:\/\/[^/]+/;

const read = (html: string, pattern: RegExp) =>
  (pattern.exec(html)?.[1] ?? "").replaceAll("&amp;", "&");

async function readPages(
  request: APIRequestContext,
  paths: string[]
): Promise<Page[]> {
  const pages: Page[] = [];
  const waiting = [...paths];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let path = waiting.shift(); path !== undefined; ) {
        const response = await request.get(path, { maxRedirects: 0 });
        const html = await response.text();
        pages.push({
          canonical: read(html, /<link rel="canonical" href="([^"]*)"/),
          description: read(html, /<meta name="description" content="([^"]*)"/),
          html,
          links: [...html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map(
            ([, href]) => href
          ),
          path,
          robots: read(html, /<meta name="robots" content="([^"]*)"/),
          status: response.status(),
          title: read(html, /<title>([^<]*)<\/title>/),
        });
        path = waiting.shift();
      }
    })
  );
  return pages;
}

const readData = ({ html }: Page) =>
  [
    ...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g),
  ].flatMap(([, json]) => JSON.parse(json)["@graph"]);

const pathOf = (url: string) => url.replace(ORIGIN, "") || "/";

const withFault = (pages: Page[], isWrong: (page: Page) => boolean) =>
  pages.filter(isWrong).map(({ path }) => path);

test.describe("being found", () => {
  test("everything in the sitemap can be listed, and says what it is", async ({
    request,
  }) => {
    test.setTimeout(120_000);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const urls = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(
      ([, url]) => url
    );
    expect(urls.length).toBeGreaterThan(570);
    const pages = await readPages(request, urls.map(pathOf));

    expect(withFault(pages, ({ status }) => status !== 200)).toEqual([]);
    expect(
      withFault(pages, ({ robots }) => robots.includes("noindex"))
    ).toEqual([]);
    expect(
      withFault(
        pages,
        ({ canonical, path }) =>
          !canonical.startsWith("http") || pathOf(canonical) !== path
      )
    ).toEqual([]);
    expect(withFault(pages, ({ title }) => title === "")).toEqual([]);
    expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length);
    expect(new Set(pages.map(({ description }) => description)).size).toBe(
      pages.length
    );
    expect(
      withFault(pages, ({ description }) => description.length < 40)
    ).toEqual([]);

    // Google asks for these three, and we never give a course ourselves
    const courses = pages.filter(({ path }) => path.startsWith("/course/"));
    expect(
      withFault(courses, (page) => {
        const course = readData(page).find((one) => one["@type"] === "Course");
        return !(
          course?.name &&
          course.description &&
          course.provider?.name === "Linköping University"
        );
      })
    ).toEqual([]);
  });

  test("private pages ask to be left out", async ({ request }) => {
    const pages = await readPages(request, [
      "/account",
      "/login",
      "/profile/7-TDDE01",
      "/profile/edit",
      "/signup",
    ]);
    expect(
      withFault(pages, ({ robots }) => !robots.includes("noindex"))
    ).toEqual([]);
  });

  test("every course can be reached by plain links from the start page", async ({
    request,
  }) => {
    test.setTimeout(60_000);
    const [start] = await readPages(request, ["/"]);
    const programmes = [...new Set(start.links)].filter((path) =>
      path.startsWith("/programme/")
    );
    expect(programmes).toHaveLength(31);
    const reached = new Set(
      (await readPages(request, programmes)).flatMap(({ links }) => links)
    );
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const courses = [...sitemap.matchAll(/(\/course\/[^<]*)<\/loc>/g)].map(
      ([, path]) => path
    );
    expect(courses.filter((path) => !reached.has(path))).toEqual([]);
  });
});

test.describe("a programme's page", () => {
  test("picks out one specialisation, and hands it to the planner", async ({
    page,
  }, { project }) => {
    await page.goto("/programme/6CDDD");
    const planner = page.getByRole("link", { name: "Plan with these courses" });
    await expect(planner).toHaveAttribute("href", "/courses?programme=6CDDD");
    if (project.name === "phone") {
      await page.getByRole("combobox", { name: /specialisations/ }).click();
      await page.getByRole("option", { name: "Secure Systems" }).click();
    } else {
      await page
        .getByRole("group", { name: /specialisations/ })
        .getByText("Secure Systems", { exact: true })
        .click();
    }
    await expect(planner).toHaveAttribute(
      "href",
      "/courses?programme=6CDDD&spec=DSEC"
    );
    await expect(page.locator("[data-must]").first()).toHaveText(
      /^[A-Z]{3,4}\d{2}/
    );
    await planner.click();
    await expect(page).toHaveURL(/programme=6CDDD&spec=DSEC/);
  });

  test("lets a student choose one of each kind", async ({ page }, {
    project,
  }) => {
    await page.goto("/programme/6CIII");
    const choose = async (group: string, name: string) => {
      if (project.name === "phone") {
        await page.getByRole("combobox", { name: group }).click();
        await page.getByRole("option", { exact: true, name }).click();
      } else {
        await page
          .getByRole("group", { name: group })
          .getByText(name, { exact: true })
          .click();
      }
    };
    // The same name stands in both kinds: one choice must leave the other alone
    await choose(
      "Technical specialisation",
      "Computer Science and Engineering"
    );
    await expect(
      page.getByRole("link", { name: "Plan with these courses" })
    ).toHaveAttribute("href", /spec=/);
    await choose("Master profile", "Finance");
    await expect(
      page.getByRole("link", { name: "Plan with this programme" })
    ).toHaveAttribute("href", "/courses?programme=6CIII");
  });

  test("an unknown programme is a 404", async ({ request }) => {
    expect((await request.get("/programme/6CXXX")).status()).toBe(404);
  });

  test("the names are there without scripts", async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/programme/6CDDD");
    await expect(
      page.locator('a[href="/course/TDDE01"]').first()
    ).toBeVisible();
    await context.close();
  });
});
