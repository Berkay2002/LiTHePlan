# LiTHePlan

A free, unofficial planner for the last terms of an engineering degree at Linköping University (LiU): find the courses you can take, see when they run, and put together your plan.

**[litheplan.vercel.app](https://litheplan.vercel.app)**. No account needed.

![The planner: a half-finished plan, and below it the courses that fit](docs/start-page.png)

## What it does

- **Finds courses** by programme, term, period, timetable block, level, huvudområde, campus, examination and language. It covers five-year civilingenjör programmes (terms 7 to 9) and two-year master's programmes (terms 1 to 3).
- **Shows the plan as a timetable.** Each open place says how many courses fit there.
- **Checks the plan:** 90 hp in total, 60 hp of it avancerad nivå, 30 hp of that in one huvudområde, courses at the same time, and courses that can't count in the same degree.
- **Shows your programme's own rules** for the degree, in the university's words, beside what your plan holds.
- **Tells you about a course:** what it asks for, which courses build on it, its scheduled hours, and what it would do to your plan. You can walk from one course to the next without going back to the list.
- **Compares two courses** side by side, and keeps a "Maybe" list of those you haven't decided on.
- **Shares a plan with a link.** The link itself holds the plan.
- **Keeps the plan in your browser.** An account is optional: it is a backup, and a way to reach the plan from another device.

## What it can't tell you

It doesn't know whether your plan meets every rule of your programme, whether you meet a course's entry requirements, or what you took in years 1 to 3. LiTHePlan has no connection to Linköping University, and courses, periods and blocks for coming terms can still change. Check your programme's syllabus on [Studieinfo](https://studieinfo.liu.se/en) or ask your study counsellor before you apply.

## Run it

You need [Bun](https://bun.sh) and Node.js 24.

```sh
bun install
bun run dev        # http://localhost:3000
```

It runs without any settings: then there are no accounts, and everything else works. To turn accounts on, put these in `.env.local`:

| Setting | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Your own Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | Its secret key, used on the server only |
| `NEXT_PUBLIC_ACCOUNT_MAIL=true` | Your project can send mail to anybody (it has its own SMTP server). Without it, new accounts are made with Google |
| `NEXT_PUBLIC_ACCOUNTS_ENABLED=false` | Turns accounts off without removing the rest |
| `NEXT_PUBLIC_BASE_URL` | The site's own address, for links and the sitemap |

## Check it

```sh
bun run check      # lint and formatting (bun run fix repairs what it can)
bun run typecheck
bun run test       # logic and course data
bun run test:e2e   # what students do, in Chromium and in Safari's engine, with a stand-in for Supabase
```

The browser tests need their browsers once: `bunx playwright install chromium webkit`.

## The course data

`data/courses.json` is built from the university's public pages. It says which day they were read and for which admission. Nobody edits it by hand; [data/README.md](data/README.md) explains how to update it each year.

## Help

Is something wrong with a course, or with the site? [Open an issue](https://github.com/Berkay2002/LiTHePlan/issues). [CONTRIBUTING.md](.github/CONTRIBUTING.md) says how to send a change.

Built with Next.js, React, Tailwind CSS and Supabase. [MIT licence](LICENSE).
