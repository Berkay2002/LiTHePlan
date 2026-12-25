# LiTHePlan

A free, unofficial planner for the last three terms of an engineering degree at Linköping University (LiU). A student finds courses, sees when they run, and puts them together to a plan. Everything a guest does works without a database and without an account.

It must never look like an official LiU site, use the university's logo, or suggest that LiU stands behind it.

## Work here

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Base UI for lists and sheets, Supabase for the optional accounts. Use Bun.

| Command | What it does |
|---|---|
| `bun run dev` | The site on port 3000. It needs no settings. |
| `bun run check`, `bun run fix` | Lint and formatting (Biome through Ultracite) |
| `bun run typecheck` | TypeScript |
| `bun run test` | Logic and course data (Vitest) |
| `bun run test:e2e` | What students do, in a browser (Playwright) |
| `bun run build` | Must pass with no environment variables at all |

- On Berkay's Windows PC, work in `F:\apps\LiTHePlan`. `next build` fails under `E:\Dev`, which is the same files through a mounted folder.
- `.env.local` on his computer points at the real database, with real students' plans. Never build, run or test against it, and never print it. Run the site in a git worktree, which has no `.env.local`.
- Never apply a migration, deploy, or push to `main` unless he asks.
- `?demo=half`, `?demo=full` and `?demo=empty` on a fresh load show sample plans. They live in memory and never touch a saved plan.

## Where things are

- `app/`: the addresses. `/` is the landing page and `/courses` the planner, which stood at `/` until December 2026: `lib/planner-address.ts` leads every old address on, for good. `/courses/all` is the plain list, for crawlers and visitors without JavaScript. `app/globals.css`: the design tokens and the base, nothing else.
- `components/ui/`: button, field, list, checkbox, sheet, message, figure, logo. `components/site/`: `<SitePage>` with header and footer. The other folders hold one part of the site each. A stylesheet stands beside the components that import it, inside `@layer components`. It stays loaded when the visitor goes on to another page, so two folders must never style the same class name.
- `components/landing/`: the landing page. Its plan, numbers and courses are a real example in `example.ts`, worked out from the data when the site is built, and `example.test.ts` fails when a yearly update makes one of its sentences untrue. The letters of the logo (`font.ts`) are for its headlines and large codes, and nowhere else on the site.
- `components/compare/`: `/compare`, two courses side by side, with the pair in the address.
- `components/plan/use-single-press.ts`: a double press counts once, on the whole site.
- `components/plan/plan-provider.tsx`: `usePlan()`, the plan on every page. The list of all courses is 730 kB, so nobody fetches it before it is needed: `useCourses()` on a page that shows the list, `useFreshPlan()` on any other page that counts the plan. `lib/plan-store.ts` reads and saves it.
- `lib/maybe-list.ts`: courses marked "Maybe", beside the plan and never counted in it. A course in the plan is decided and doesn't show its mark. `lib/course-walk.ts`: a page with a list calls `startWalk()` just before one of its courses opens, and the course page walks on from there.
- `instrumentation-client.ts` turns page transitions off in Safari, whose engine crashes on them. Don't take it away without walking fast through courses in WebKit.
- `lib/sheet-history.ts`: Back closes an open sheet. `Sheet` and `Select` in `components/ui` do it by themselves; anything new that covers the page calls `useBack()`.
- `assets/logo.svg`: the logo everywhere, share pictures too: the name as outlines of Big Shoulders Display, weight 900 (Open Font License), Berkay's choice. It has a `viewBox`, its `height` in the header, and `currentColor` for ink. `app/icon.svg` is the small mark: `bun run icons` draws every icon file from it.
- `lib/`: logic without React, with its test beside it.
- `data/`: the courses. `scripts/catalogue/` builds them.

## The course data

`data/courses.json` is read from the university's public pages, Studieinfo. Never edit it by hand and never fill in a value the source doesn't have: say "not stated". `data/README.md` explains the yearly update. The university types ' and " - ", the site writes ’ and " – ": `withApostrophes()` does that as the data is loaded.

- A course's time is `offerings`: term, period and blocks. Never work out time or credits from the flat fields `term`, `period`, `block` and `pace`.
- Read them through `offeringsFor(course, programme)`: some courses have a term that only master's students have.
- Terms are 7, 8 and 9 in the data, also for the two-year master's programmes. Those students read 1, 2 and 3: `termNumber(term, kind)`.
- An exclusion ("can't count together") often stands on only one of the two courses. `lib/course-conflict-utils.ts` looks both ways.
- Credits count once per course, in the term it is placed in. The university states them for the whole course only: a piece that is one of two says “6 hp in all”, never a share.
- `periods: { 1: [3], 2: [] }` means that the course runs in period 2 too, without a set block. It is drawn there, under the four blocks.

## Plans and accounts

- The plan in the browser is the working plan: localStorage key `student_profile`, with whole course objects inside. Plans saved by every version since 2025 must still open. Changing the format needs a test with an old plan.
- A course that is no longer given stays in the plan, and the student is told. Never change a plan silently.
- A link `/profile/7-TDDE01_8-…` holds the whole plan (`lib/plan-link.ts`). Old links with an id read the database.
- An account is a backup of the browser's plan. `lib/accounts.ts` decides whether accounts are on; without Supabase's settings the site hides them. Never write to an account before its plan has been read.

## The design

**The one idea: a course is drawn as the exact time it takes, and the plan is the gaps those pieces fill.** Time is always the same figure: 2 periods side by side, 4 blocks down. Heavy is taken, thin is open, in type as well as in shape.

Berkay's own words outrank everything here: practical first, but not plain. No sidebar in the planner. A calm phone. Nothing on top of anything else. Neutral greys without a tint, courses in black (white in the dark theme), and orange-red only for a clash: he turned down wine red, graphite, petrol, blue, aubergine and brown. No yellow and no marker-pen patches. No browser-default controls.

### What may be used, and for what

Use the roles in `app/globals.css`, never a raw colour. Tailwind's own colours are switched off. What can't read CSS (share pictures, the manifest) takes the same values through `lib/colours.ts`.

| Role | Only for |
|---|---|
| `clash`, `on-clash` | Two courses at the same time, and the words that say so. Not for errors, warnings or deleting. |
| `piece`, `on-piece` | A course on avancerad nivå |
| `sheet` | Fields, buttons to press, a course on grundnivå (with an ink outline) |
| `gap`, `taken` | In a small figure: an open place, and one your plan already uses |
| `ink`, `on-ink` | Text, and the one filled button of a view |
| `soft` | Text you can skip |
| `hover`, `rule` | What the mouse is over, thin lines |

What is chosen has a 2 px ink outline. Say a state in words too, never in colour alone.

| Type (Anek Latin) | Size |
|---|---|
| The large number of a page | 64 to 88 px on a computer, 44 px on a phone, weight 700. A course page's code fills its column instead. |
| `h1` | 44 px on a computer, 30 px on a phone |
| `h2`, a course's code in the plan | 22 px |
| Open numbers | 40 px, weight 300 |
| Text | 16 to 17 px, small text never under 14 px (codes in the shut strip: 13 px, bold) |

Codes, sums and headings are 112 % wide.

### Rules for every page

1. One large moment per page, and it carries information. A page with nothing large isn't finished. On a phone, at most one large number per screen.
2. One movement that is the site's own: a course flies from its row to its place, and the plan draws together as the list scrolls. Everything else answers a press within 320 ms. Nothing moves with reduced motion.
3. The plan is the largest thing in the planner and on the plan page on a computer. A clash is always two pieces pushed apart (`FigureClash` in small). Every state of time uses the figure: no calendar icons, badges, rings or progress bars for it.
4. On a phone, taken courses have full size, and open places are one quiet line per period. Never 24 equal places. The landing page is the exception: there the whole plan is the picture, and its open places carry names.
5. An open number stands only where you can press it, with the word "fit".
6. What stays while the page scrolls is at most 56 px high on a phone and 150 px on a computer. A message takes the place of what stands at the top there: the header, the small plan or the search row. Nothing moves for it, it never covers the list, and it can be closed.
7. Lines and space separate things. No cards, shadows, tinted boxes, or corners rounder than 3 px.
8. Say a thing once per screen, in few plain words. Keep hp, grundnivå, avancerad nivå and huvudområde in Swedish.
9. Every control is the site's own and still works with a keyboard, a screen reader and touch: 44 px to press, a visible focus, one Tab stop for a whole plan and arrow keys inside it. The list of a `Select` is a sheet on a phone; on a computer it hangs down under its field, and one with groups is a sheet there too. It only opens upwards, over the plan, where a low window leaves no room below.
10. Look at 320, 390, 768, 1024, 1440 and 1920 px, light and dark, a phone lying down, text at 200 %, and without JavaScript, before you call a page done. A phone gets at least 95 in Lighthouse's performance and 100 in the rest.
