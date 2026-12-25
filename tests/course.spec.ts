import { expect, type Page, test } from "@playwright/test";

const WALK = {
  from: "/courses?programme=6CDDD&term=7",
  ids: ["TDDD41", "TDDE01", "TSBK07"],
  label: "Computer Science and Engineering, term 7",
};

/** As if the visitor came from a list of courses. */
const comeFromList = (page: Page) =>
  page.addInitScript(
    (walk) => sessionStorage.setItem("course_walk", JSON.stringify(walk)),
    WALK
  );

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test.describe("a course page", () => {
  test("shows what still comes after it in each term", async ({ page }) => {
    await page.goto("/course/TDDE01");
    const after = page.locator("#after");
    await expect(after.locator("[data-over]")).toHaveCount(0);
    await after.getByRole("button", { name: "term 9" }).click();
    await expect(after).toContainText("none of the 6 comes after it");
    await expect(after.locator("[data-over]")).toHaveCount(6);
    // The piece itself moved down to the last term
    await expect(
      after.getByRole("listitem").filter({ hasText: "Term 9" }).first()
    ).toContainText("TDDE01");
  });

  test("is red only where two courses meet, not at the other's other half", async ({
    page,
  }) => {
    await page.goto("/course/TNM096?demo=full");
    const way = page.locator(".way").filter({ hasText: "Clashes with TSBK07" });
    await expect(way.locator(".time-shared[data-clash]")).toHaveCount(1);
    await expect(
      way.locator(".time-others").filter({ hasText: "TSBK07" })
    ).toHaveCount(1);
    await expect(way.locator(".time-others[data-clash]")).toHaveCount(0);
  });

  test("ends a clash by moving the other course", async ({ page }) => {
    await page.goto("/course/TSBB08?demo=half");
    const first = page.locator(".way").first();
    await expect(first).toContainText("Clashes with TDDE45");
    await page.getByRole("button", { name: "Move TDDE45 to term 9" }).click();
    await expect(first).toContainText("Fits your plan");
  });

  test("says what the plan has with it and without it", async ({ page }) => {
    await page.goto("/course/TSBK07");
    const sums = page.getByRole("region", { name: "Your plan with it" });
    await expect(sums).toHaveCount(0);
    await page.getByRole("button", { name: "Add to term 8" }).click();
    await expect(sums).toContainText("6 of 90 hp");
    await expect(sums).toContainText("0 without it");
  });

  test("counts only one of two courses that exclude each other", async ({
    page,
  }) => {
    await page.goto("/course/TANA21");
    await page
      .getByRole("button", { name: /^Add to term/ })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: /^Remove from term/ })
    ).toBeVisible();
    await page.goto("/course/TANA24");
    const sums = page.getByRole("region", { name: "Your plan with it" });
    await expect(sums).toContainText("only one of TANA21 and TANA24 counts");
    await expect(sums).toContainText("6 of 90 hp");
    // It can't be a maybe once it is in the plan
    await expect(page.getByRole("button", { name: "Maybe" })).toBeVisible();
    await page.goto("/course/TANA21");
    await expect(sums).toBeVisible();
    await expect(page.getByRole("button", { name: "Maybe" })).toBeHidden();
  });

  test("counts what comes after for the student who reads", async ({
    page,
  }) => {
    await page.goto("/course/TPPE82");
    const after = page.locator("#after");
    await expect(after).toContainText("1 of the 2 comes after it");
    await expect(after).toContainText("only in master’s programmes");
    // The sentence stands once on the page
    await expect(page.getByText(/comes? after/)).toHaveCount(1);
  });

  test("speaks to an engineer until a programme is chosen", async ({
    page,
  }) => {
    // Term 7 is only in a master's programme's plan
    await page.goto("/course/TDDD61");
    const [first, second] = [
      page.locator(".way").first(),
      page.locator(".way").last(),
    ];
    await expect(first).toContainText(
      "Only in the plans of master’s programmes"
    );
    await expect(second).not.toContainText("Only in the plans");
    await expect(
      page.getByRole("heading", { name: "What fits beside it in term 9" })
    ).toBeVisible();
    // Only master's programmes have it: their own numbers, and nothing to except
    await page.goto("/course/TAMS11");
    await expect(page.locator(".way-head").first()).toContainText("Term 1");
    await expect(page.locator(".ways")).not.toContainText("Only in the plans");
  });

  test("draws a clash in the plan as two pieces pushed apart", async ({
    page,
  }) => {
    await page.goto("/course/TNM108?demo=half");
    const clash = page.locator(".time-others[data-clash] .time-rival");
    await expect(clash).toHaveText(["TDDD04", "TDTS08"]);
    const [first, second] = await clash.evaluateAll((pieces) =>
      pieces.map((piece) => piece.getBoundingClientRect().x)
    );
    expect(second).toBeGreaterThan(first + 10);
  });

  test("shows outcomes that are written as running text", async ({ page }) => {
    await page.goto("/course/TAOP18");
    await page.getByText("What you can do afterwards").click();
    await expect(
      page.getByText("ability to model optimization problems")
    ).toBeVisible();
  });

  for (const id of ["TDDE01", "TDTS08", "TDDD04", "TEAE01", "TSBK07"]) {
    test(`opens as many programmes of ${id} as it says`, async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem("litheplan-programme", "6CMJU")
      );
      await page.goto(`/course/${id}`);
      const more = page.getByText(/^In \d+ more$/);
      const count = Number((await more.innerText()).match(/\d+/)?.[0]);
      await more.click();
      await expect(
        page.locator(".programmes details .course-programmes-names > li")
      ).toHaveCount(count);
    });
  }

  test("calls a group of elective courses by its own name", async ({
    page,
  }) => {
    await page.goto("/course/TDDE01");
    await page.getByText("Show each programme").click();
    await expect(
      page.getByText(/^Elective courses for students with replaced/)
    ).toBeVisible();
    await expect(page.getByText(/Elective in Elective/)).toHaveCount(0);
  });

  // Nobody, an engineer and a master's student have the courses at different times
  for (const programme of [null, "6CMJU", "6MICS"]) {
    test(`leads to as many courses at that time as it says, with ${programme ?? "no programme"}`, async ({
      page,
    }) => {
      await page.addInitScript((code) => {
        if (code) {
          localStorage.setItem("litheplan-programme", code);
        }
      }, programme);
      await page.goto("/course/TDDE01");
      // The course's place in the programme can take a second line once it is known
      await page.waitForLoadState("networkidle");
      await page.getByText("What fits beside it").click();
      const more = page.getByRole("link", { name: /^and \d+ more$/ }).first();
      const count = Number((await more.innerText()).match(/\d+/)?.[0]);
      await more.click();
      await expect(
        page.getByText(`${count + 1} courses`, { exact: true })
      ).toBeVisible();
    });
  }

  test("tells two times in one term apart by their headings", async ({
    page,
  }) => {
    await page.goto("/course/TEAE01");
    const heads = await page.locator(".way-head").allInnerTexts();
    expect(new Set(heads).size).toBe(heads.length);
    expect(heads[0]).toContain("period 1");
  });

  test("doesn't move under the finger of a new visitor", async ({ page }) => {
    await page.addInitScript(() => {
      const look = () => {
        const top = document.querySelector<HTMLElement>(".ways")?.offsetTop;
        if (top) {
          const seen = document.documentElement.dataset;
          seen.tops = [...new Set([...(seen.tops ?? "").split(" "), `${top}`])]
            .filter(Boolean)
            .join(" ");
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goto("/course/TDDE01");
    await expect(page.locator(".ways-yours")).toHaveText(/./);
    expect(
      await page.evaluate(() => document.documentElement.dataset.tops)
    ).toMatch(/^\d+$/);
  });

  test("hides each programme again", async ({ page }) => {
    await page.goto("/course/TDDE01");
    await page.getByText("Show each programme").click();
    await page.getByText("Hide each programme").click();
    await expect(page.getByText("Show each programme")).toBeVisible();
  });

  test("lets the hours fill the width", async ({ page }) => {
    await page.goto("/course/TDDD49");
    const [lines, room] = await page
      .locator(".hours-lines > span, .hours-body")
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().width))
      .then((widths) => widths.slice(0, 2).sort((a, b) => a - b));
    expect(room - lines).toBeLessThan(1);
  });

  test("opens the visitor's own programme first", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("litheplan-programme", "6CDDD")
    );
    await page.goto("/course/TSBK07");
    await expect(
      page.locator('.programmes > ul a[href="/programme/6CDDD"]')
    ).toBeVisible();
    await expect(page.locator(".programmes > ul > li")).toHaveCount(1);
  });

  test("never takes hours nobody filled in for a course without teaching", async ({
    page,
  }) => {
    await page.goto("/course/TAMS48");
    await expect(page.locator("#hours")).toContainText("None scheduled yet");
    await expect(page.locator("#hours")).not.toContainText("on your own");
  });

  test("keeps a course on the maybe list", async ({ page }) => {
    await page.goto("/course/TSBK07");
    await page.getByRole("button", { name: "Maybe" }).click();
    await page.reload();
    const maybe = page.getByRole("button", { name: "Maybe" });
    await expect(maybe).toHaveAttribute("aria-pressed", "true");
    // Nothing moves under the finger that takes it back
    const before = await maybe.boundingBox();
    await maybe.click();
    await expect(maybe).toHaveAttribute("aria-pressed", "false");
    expect(await maybe.boundingBox()).toEqual(before);
  });

  test("shows all but the plan without scripts", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/course/TDDE01");
    await expect(page.locator("#after")).toContainText("Bayesian Learning");
    await expect(page.locator("#hours")).toContainText("48 scheduled");
    // Nothing to press that can't answer
    await expect(page.locator("article button:visible")).toHaveText(["term 7"]);
    await expect(
      page.getByRole("link", { name: "TDDE01 on Studieinfo" })
    ).toBeVisible();
    await context.close();
  });
});

test.describe("walking through the list", () => {
  test("starts at a programme's page", async ({ page }) => {
    await page.goto("/programme/6CDDD");
    const [first, second] = await page
      .locator("#term-7 li a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    await page.locator(`#term-7 a[href="${first}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${first}$`));
    await page.locator('.walk-way[data-way="next"]').click();
    await expect(page).toHaveURL(new RegExp(`${second}$`));
    await page
      .getByRole("link", { name: "Computer Science and Engineering" })
      .first()
      .click();
    await expect(page).toHaveURL(/\/programme\/6CDDD$/);
  });

  test("goes on with the arrow keys and back to the list", async ({ page }) => {
    await comeFromList(page);
    await page.goto("/course/TDDE01");
    const back = page.getByRole("link", { name: WALK.label }).first();
    await expect(back).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/\/course\/TSBK07$/);
    // The last one: there is nothing to go on to
    await expect(page.locator('.walk-way[data-way="next"]')).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect(page).toHaveURL(/\/course\/TDDE01$/);
    await back.click();
    await expect(page).toHaveURL(/\/courses\?programme=6CDDD&term=7/);
  });

  test("goes on with a swipe, and springs back from a short one", async ({
    page,
  }, { project }) => {
    // biome-ignore lint/suspicious/noSkippedTests: only the phone of the two has touch
    test.skip(project.name === "computer", "A computer has no finger");
    await comeFromList(page);
    await page.goto("/course/TDDE01");
    await expect(page.locator(".walk-way").first()).toBeVisible();
    const swipe = (from: number, to: number) =>
      page.evaluate(
        async ([start, end]) => {
          const article = document.querySelector("article");
          const send = (type: string, clientX: number) => {
            const touch = { clientX, clientY: 400, identifier: 1 };
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, {
              changedTouches: [touch],
              touches: type === "touchend" ? [] : [touch],
            });
            article?.dispatchEvent(event);
          };
          send("touchstart", start);
          for (const step of [0.25, 0.5, 0.75, 1]) {
            await new Promise((done) => setTimeout(done, 60));
            send("touchmove", start + (end - start) * step);
          }
          send("touchend", end);
        },
        [from, to]
      );
    await swipe(300, 260);
    await expect(page).toHaveURL(/\/course\/TDDE01$/);
    await swipe(300, 90);
    await expect(page).toHaveURL(/\/course\/TSBK07$/);
  });

  test("shows no bar to somebody who came another way", async ({ page }) => {
    await page.goto("/course/TDDE01");
    await expect(page.locator(".walk-way")).toHaveCount(0);
  });
});
