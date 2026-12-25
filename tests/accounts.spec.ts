import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { allCourses } from "./helpers/courses";
import { STANDIN } from "./helpers/standin-address";
import { isComputer, leavePlan, planOf, student } from "./helpers/student";

interface Row {
  id: string;
  is_public: boolean;
  profile_data: { terms: Record<number, { id: string }[]> };
  user_id: string;
}

const PASSWORD = "correct-horse-battery";

const tell = async (path: string, body: unknown = {}) =>
  (
    await fetch(`${STANDIN}${path}`, {
      body: JSON.stringify(body),
      method: "POST",
    })
  ).json();

/** Every test has its own person, so that they can run side by side. */
const makeUser = async (): Promise<{ email: string; id: string }> =>
  tell("/__user", { email: `${randomUUID()}@example.com`, password: PASSWORD });

const savePlan = (userId: string, plan: string, more = {}): Promise<Row> =>
  tell("/__plan", {
    is_public: false,
    profile_data: JSON.parse(plan),
    user_id: userId,
    ...more,
  });

/** The codes in the account, per term, or null when it has no plan. */
const inAccount = async (userId: string) => {
  const { plans } = (await tell("/__state")) as { plans: Row[] };
  const rows = plans.filter(({ user_id }) => user_id === userId);
  expect(rows.length).toBeLessThanOrEqual(1);
  const terms = rows[0]?.profile_data.terms;
  const codes = (term: number) => terms[term].map(({ id }) => id).sort();
  return terms ? { 7: codes(7), 8: codes(8), 9: codes(9) } : null;
};

const signIn = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { exact: true, name: "Sign in" }).click();
};

const otherDevice = async (browser: Browser) =>
  (await browser.newContext()).newPage();

const expectSaved = (page: Page) =>
  expect(page.getByRole("main")).toContainText(
    "in this browser and your account"
  );

test.beforeAll(() => tell("/__migrate"));

test("a guest's page never asks Supabase anything", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(STANDIN)) {
      asked.push(request.url());
    }
  });
  const me = student(page);
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  await me.openPlan();
  expect(asked).toEqual([]);
});

test("a guest's plan goes with them into a new account, and to another device", async ({
  browser,
  context,
  page,
}) => {
  const user = await makeUser();
  await leavePlan(context, planOf(allCourses, { 8: ["TSBK07"] }));
  const me = student(page);
  await signIn(page, user.email);
  await page
    .getByRole("dialog", { name: "Is this your plan?" })
    .getByRole("button", { name: "Save it to my account" })
    .click();
  await expect
    .poll(() => inAccount(user.id))
    .toEqual({ 7: [], 8: ["TSBK07"], 9: [] });

  const phone = await otherDevice(browser);
  const there = student(phone);
  await signIn(phone, user.email);
  await there.expectPlan({ 8: ["TSBK07"] });

  // A change there reaches the first device the next time it is looked at.
  await there.openCourses();
  await there.findAndAdd("TDDD20", 8);
  await expect
    .poll(() => inAccount(user.id))
    .toMatchObject({ 8: ["TDDD20", "TSBK07"] });
  await page.reload();
  await me.expectPlan({ 8: ["TDDD20", "TSBK07"] });
});

test("two different plans: asks which to keep, and puts the other aside", async ({
  context,
  page,
}) => {
  const user = await makeUser();
  await savePlan(user.id, planOf(allCourses, { 7: ["TDDE01"] }));
  await leavePlan(context, planOf(allCourses, { 8: ["TSBK07"] }));
  await signIn(page, user.email);
  const question = page.getByRole("dialog", {
    name: "Which plan do you want to keep?",
  });
  await expect(question).toContainText("TDDE01");
  await expect(question).toContainText("TSBK07");
  // Nothing is overwritten before the answer.
  expect(await inAccount(user.id)).toMatchObject({ 7: ["TDDE01"], 8: [] });

  await question.getByRole("button", { name: "Use my account’s plan" }).click();
  await student(page).expectPlan({ 7: ["TDDE01"], 8: [] });

  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Plans put aside" })
  ).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Open" }).click();
  await expect(page.getByRole("main")).toContainText("TSBK07");
  await expect(page.getByRole("main")).toContainText("A plan of your own");
  await expect(
    page.getByRole("button", { name: "Take this plan back" })
  ).toBeVisible();

  // Removing it can be taken back, and the other tab follows.
  await page.goto("/account");
  const second = await context.newPage();
  await second.goto("/account");
  const asideHere = page.getByRole("heading", { name: "Plans put aside" });
  const asideThere = second.getByRole("heading", { name: "Plans put aside" });
  await expect(asideThere).toBeVisible();
  await page.getByRole("button", { exact: true, name: "Remove" }).click();
  await expect(asideHere).toBeHidden();
  await expect(asideThere).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(asideHere).toBeFocused();
  await expect(asideThere).toBeVisible();
});

test("a link for a new password that is too old leads on to a new one", async ({
  page,
}) => {
  await page.goto("/new-password?token_hash=used");
  await page.getByLabel("New password").fill(PASSWORD);
  await page.getByRole("button", { name: "Save the new password" }).click();
  await page.getByRole("link", { name: "Ask for a new link" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("a wrong password, a taken address and a short password are explained", async ({
  page,
}) => {
  const user = await makeUser();
  await page.goto("/login");
  const planned = page.getByText("planned in this browser");
  const before = await planned.boundingBox();
  await signIn(page, user.email, "wrong-password");
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(
    "The email address or the password is wrong."
  );
  if (isComputer(page)) {
    // It stands beside the form there
    expect(await planned.boundingBox()).toEqual(before);
  }

  await page.goto("/signup");
  // Whoever is new never had a user name, so the page doesn't speak of one
  await page.getByLabel("Email address").fill("elin");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("main")).toContainText(
    "Enter your whole email address"
  );
  await page.getByLabel("Email address").fill(`${randomUUID()}@example.com`);
  await page.getByLabel("New password").fill("short");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("main")).toContainText(
    "Use at least 8 characters."
  );
  await page.getByLabel("New password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/profile\/edit$/);
});

test("planning goes on when the account doesn't answer, and is saved afterwards", async ({
  page,
}) => {
  const user = await makeUser();
  const me = student(page);
  await signIn(page, user.email);
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await tell("/__fault", {
    how: 500,
    kind: "write",
    times: 1,
    who: user.email,
  });
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  // Beside "Account" in the header, or in the menu on a phone.
  await expect(page.getByText(", not saved").first()).toBeAttached();

  // Tried again on its own, or when the page is opened anew.
  await page.goto("/account");
  await expect.poll(() => inAccount(user.id)).toMatchObject({ 8: ["TSBK07"] });
  await expectSaved(page);
});

test("never says that the plan is in the account before it knows", async ({
  page,
}) => {
  const user = await makeUser();
  const me = student(page);
  await signIn(page, user.email);
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await tell("/__fault", { how: 500, kind: "write", who: user.email });
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  // The account answers late: the page has to be honest in the meantime too.
  await tell("/__fault", {
    delayMs: 4000,
    how: "slow",
    kind: "read",
    who: user.email,
  });
  await page.goto("/account");
  const main = page.getByRole("main");
  await expect(main).toContainText(user.email);
  await expect(main).not.toContainText("and your account", { timeout: 1 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("dialog", { name: "Sign out" })
  ).not.toContainText("Your plan stays in your account.", { timeout: 1 });
  await page.keyboard.press("Escape");
  await expect(main).toContainText("Not saved to your account.", {
    timeout: 15_000,
  });
  await expect(main).not.toContainText("and your account");
});

test("a Supabase that never answers doesn't stop the page", async ({
  page,
}) => {
  const user = await makeUser();
  await signIn(page, user.email);
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await tell("/__fault", { how: "silence", kind: "read", who: user.email });
  const me = student(page);
  await me.openCourses();
  await me.findAndAdd("TSBK07", 8);
  await me.openPlan();
  await me.expectShown({ 8: ["TSBK07"] });
});

test("signing out on a shared computer leaves nothing behind", async ({
  page,
}) => {
  const user = await makeUser();
  await savePlan(user.id, planOf(allCourses, { 7: ["TDDE01"] }));
  await signIn(page, user.email);
  await student(page).expectPlan({ 7: ["TDDE01"] });
  await page.evaluate(() =>
    localStorage.setItem("maybe_courses", '["TBMI26"]')
  );
  await page.goto("/account");
  await expectSaved(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page
    .getByRole("button", { name: "Sign out and clear this browser" })
    .click();
  await expect(page).toHaveURL(/\/courses$/);
  const left = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(left).not.toContain("TDDE01");
  expect(left).not.toContain("TBMI26");
  expect(await page.context().cookies()).toEqual([]);
  expect(await inAccount(user.id)).toMatchObject({ 7: ["TDDE01"] });
});

test("signing out asks about a plan put aside, also when the plan is empty", async ({
  context,
  page,
}) => {
  const user = await makeUser();
  await savePlan(user.id, planOf(allCourses, {}));
  await leavePlan(context, planOf(allCourses, { 7: ["TDDE01"] }));
  await signIn(page, user.email);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Start with an empty plan" })
    .click();
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Plans put aside" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page
    .getByRole("button", { name: "Sign out and clear this browser" })
    .click();
  await expect(page).toHaveURL(/\/courses$/);
  const left = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(left).not.toContain("TDDE01");
});

test("deleting the account removes its plan and keeps the one in the browser", async ({
  page,
}) => {
  const user = await makeUser();
  await savePlan(user.id, planOf(allCourses, { 7: ["TDDE01"] }));
  await signIn(page, user.email);
  await student(page).expectPlan({ 7: ["TDDE01"] });
  await page.goto("/account");
  await expectSaved(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(
    page.getByRole("heading", { name: "Your account is deleted" })
  ).toBeVisible();
  const { users } = (await tell("/__state")) as { users: { id: string }[] };
  expect(users.map(({ id }) => id)).not.toContain(user.id);
  expect(await inAccount(user.id)).toBeNull();

  // It may be the last copy, so clearing the browser can be taken back.
  await page.getByRole("button", { name: "Clear this browser too" }).click();
  await expect(page.getByRole("main")).toContainText("Nothing planned");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("main")).toContainText("6 hp");
  await student(page).expectPlan({ 7: ["TDDE01"] });
});

test("an old shared link opens for anybody, a private plan for nobody else", async ({
  page,
}) => {
  const user = await makeUser();
  const plan = planOf(allCourses, { 8: ["TSBK07"] });
  const open = await savePlan(user.id, plan, { is_public: true });
  await page.goto(`/profile/${open.id}`);
  await expect(page.getByRole("link", { name: /TSBK07/ })).toBeVisible();
  expect(await page.content()).not.toContain(user.email);
  expect(await page.content()).not.toContain(user.id);

  const hidden = await savePlan((await makeUser()).id, plan);
  await page.goto(`/profile/${hidden.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "This plan is gone"
  );
  expect(await page.content()).not.toContain("TSBK07");
});

test("the way back from Google never leads off the site", async ({ page }) => {
  await page.goto("/api/auth/callback?code=x&next=https://example.com");
  await expect(page).toHaveURL(/:\d+\/login\?problem=/);
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText(
    "You weren’t signed in"
  );
});
