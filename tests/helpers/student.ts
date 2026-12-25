import { type BrowserContext, expect, type Page } from "@playwright/test";

type Terms = Record<7 | 8 | 9, string[]>;

/** Where the plan has room to show all three terms at once. */
export const isComputer = (page: Page) =>
  (page.viewportSize()?.width ?? 0) >= 1024;

/**
 * What a student does on the site, in the words the site uses. When a button is renamed, this is the only file to
 * change. What the plan holds is read from the browser's storage, because that is what has to survive.
 */
export const student = (page: Page) => {
  const row = (code: string) =>
    page
      .getByRole("listitem")
      .filter({ has: page.locator(`a[href="/course/${code}"]`) });

  const waitForCourses = () =>
    // The page is ready when the browser has the whole list: until then only the first rows are there.
    page.waitForFunction(() =>
      performance
        .getEntriesByType("resource")
        .some(({ name }) => name.endsWith("/courses.json"))
    );

  return {
    row,

    async openCourses(query = "") {
      await page.goto(`/courses${query}`);
      await waitForCourses();
    },

    async openPlan() {
      await page.goto("/profile/edit");
      await expect(
        page.getByRole("heading", { level: 1, name: "My plan" })
      ).toBeVisible();
      await waitForCourses();
    },

    /** By the link in the header, as a visitor does, without loading the page anew. */
    async followToPlan() {
      await page
        .getByRole("link", { name: "My plan" })
        .filter({ visible: true })
        .first()
        .click();
      await expect(page).toHaveURL(/\/profile\/edit/);
    },

    /** By name, as it stands in the planner. On a phone the master's programmes are under their own tab. */
    async chooseProgramme(name: string, kind?: "master") {
      const tab = page.locator(`input[data-kind="${kind}"]`);
      if (kind && !isComputer(page)) {
        await tab.locator("..").click();
      }
      await page
        .locator(`[data-kind="${kind ?? "civilingenjör"}"]`)
        .getByRole("link", { name: new RegExp(`^${name} \\d+ courses`) })
        .click();
      await expect(
        page.getByRole("heading", { exact: true, name })
      ).toBeVisible();
    },

    /** On a computer the filters stand above the list; on a phone they open in a sheet. */
    async filterByPlace(place: {
      block: number;
      period: number;
      term: number;
    }) {
      if (isComputer(page)) {
        for (const name of [
          `Term ${place.term}`,
          `Period ${place.period}`,
          `Block ${place.block}`,
        ]) {
          await page.getByRole("button", { exact: true, name }).click();
        }
        return;
      }
      await page.getByRole("button", { name: /^Filters/ }).click();
      const filters = page.getByRole("dialog", { name: "Filters" });
      for (const name of [
        `^Term ${place.term}`,
        `^Period ${place.period}, block ${place.block}`,
        "^Show \\d+ course",
      ]) {
        await filters.getByRole("button", { name: new RegExp(name) }).click();
      }
      await expect(filters).toBeHidden();
    },

    async search(text: string) {
      await page.getByRole("searchbox", { name: "Search courses" }).fill(text);
    },

    async add(code: string) {
      await row(code)
        .getByRole("button", { name: `Add ${code} to your plan` })
        .click();
    },

    /** The question a course asks when it is given in more than one term, or more than once. */
    whenQuestion: (code: string) =>
      page.getByRole("dialog", { name: `When will you take ${code}?` }),

    async chooseTerm(code: string, term: number) {
      await this.whenQuestion(code)
        .getByRole("button", { name: new RegExp(`^Add to term ${term}`) })
        .first()
        .click();
    },

    /** Finds a course by its code and adds it, answering "which term" if the site asks. */
    async findAndAdd(code: string, term: 7 | 8 | 9) {
      await this.search(code);
      await this.add(code);
      const question = this.whenQuestion(code);
      const added = row(code).getByRole("button", {
        name: new RegExp(`^Remove ${code}`),
      });
      await expect(question.or(added).first()).toBeVisible();
      if (await question.isVisible()) {
        await this.chooseTerm(code, term);
      }
      await this.expectPlan({ [term]: expect.arrayContaining([code]) });
    },

    /** The course as it stands in one term of the plan page. A phone shows one term at a time. */
    async inPlan(code: string, term: number) {
      if (!isComputer(page)) {
        await page
          .getByRole("button", { name: new RegExp(`^Term ${term} `) })
          .click();
      }
      return page
        .getByRole("region", { name: `Term ${term}` })
        .getByRole("button", {
          name: new RegExp(`^${code} |^(?!Move ).* ${code} `),
        })
        .first();
    },

    /** Opens a course from the plan page. */
    async openInPlan(code: string, term: number) {
      await (await this.inPlan(code, term)).click();
      const sheet = page.getByRole("dialog", { name: code });
      await expect(sheet).toBeVisible();
      return sheet;
    },

    async undo() {
      await page.getByRole("button", { name: "Undo" }).click();
    },

    savedPlan: (): Promise<Terms> =>
      page.evaluate(() => {
        const plan = JSON.parse(
          localStorage.getItem("student_profile") ?? '{"terms":{}}'
        );
        const ids = (term: number) =>
          (plan.terms[term] ?? []).map(({ id }: { id: string }) => id).sort();
        return { 7: ids(7), 8: ids(8), 9: ids(9) };
      }),

    async expectPlan(terms: Partial<Record<7 | 8 | 9, unknown>>) {
      await expect.poll(() => this.savedPlan()).toMatchObject(terms);
    },

    /** The plan page shows these courses, each in its term. */
    async expectShown(terms: Record<number, string[]>) {
      for (const [term, codes] of Object.entries(terms)) {
        for (const code of codes) {
          await expect(await this.inPlan(code, Number(term))).toBeVisible();
        }
      }
    },
  };
};

/** Puts a plan in the browser before the site has run, as an earlier version of it left it there. */
export const leavePlan = (context: BrowserContext, plan: string) =>
  context.addInitScript((text) => {
    if (!sessionStorage.getItem("plan-left")) {
      sessionStorage.setItem("plan-left", "yes");
      localStorage.setItem("student_profile", text);
    }
  }, plan);

export const planOf = (
  courses: readonly { id: string }[],
  codes: Partial<Terms>
) =>
  JSON.stringify({
    created_at: "2026-10-01T10:00:00.000Z",
    id: "test",
    metadata: { advanced_credits: 0, is_valid: true, total_credits: 0 },
    name: "My Master's Plan",
    terms: Object.fromEntries(
      ([7, 8, 9] as const).map((term) => [
        term,
        (codes[term] ?? []).map((code) => ({
          ...courses.find(({ id }) => id === code),
          term,
        })),
      ])
    ),
    updated_at: "2026-10-01T10:00:00.000Z",
  });
