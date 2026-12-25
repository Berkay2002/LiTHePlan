import { type BrowserContext, expect, type Page } from "@playwright/test";

type Terms = Record<7 | 8 | 9, string[]>;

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
      await page.goto(`/${query}`);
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

    async chooseProgramme(name: string) {
      await page
        .getByRole("combobox", { name: "Your programme" })
        .filter({ visible: true })
        .click();
      await page.getByRole("option", { exact: true, name }).click();
    },

    async search(text: string) {
      await page.getByRole("searchbox", { name: "Search courses" }).fill(text);
    },

    async add(code: string) {
      await row(code)
        .getByRole("button", { name: `Add ${code} to your plan` })
        .click();
    },

    /** Finds a course by its code and adds it, answering "which term" if the site asks. */
    async findAndAdd(code: string, term: 7 | 8 | 9) {
      await this.search(code);
      await this.add(code);
      const question = page.getByRole("dialog", {
        name: `Which term for ${code}?`,
      });
      const added = page.getByText(new RegExp(`^${code} added to term`));
      await expect(question.or(added).first()).toBeVisible();
      if (await question.isVisible()) {
        await question.getByRole("button", { name: `Term ${term}` }).click();
      }
      await this.expectPlan({ [term]: expect.arrayContaining([code]) });
    },

    /** Opens a course from the plan page. */
    async openInPlan(code: string) {
      await page
        .getByRole("main")
        .getByRole("button", { name: new RegExp(`^${code} `) })
        .first()
        .click();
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

    /** The course codes the plan page shows. */
    async expectShown(codes: string[]) {
      for (const code of codes) {
        await expect(
          page
            .getByRole("main")
            .getByRole("button", { name: new RegExp(`^${code} `) })
            .first()
        ).toBeVisible();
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
