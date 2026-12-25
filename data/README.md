# The course data

`courses.json`, `course-details.json` and `programme-rules.json` are built from the university's public pages on studieinfo.liu.se. Nobody edits them by hand.
`rules/<programme>.json` is read by a person and holds each programme's requirements in the university's own words.

| Command | What it does |
|---|---|
| `bun run data:build` | Reads the pages (one at a time, 1.6 s apart; about 1,200 pages, so about an hour) and writes the files. Downloaded pages stay in `.cache/studieinfo`. |
| `CATALOGUE_OFFLINE=1 bun run data:build` | The same from the cache only. |
| `bun run data:check` | Stops on missing or strange values. The unit tests run it too. |

## A new year
1. In `scripts/catalogue/build.ts`, set `ADMISSION` to the students who start term 7 next autumn, `MASTER_ADMISSION` three years later, and `RECENT` one year on.
2. Delete `.cache/studieinfo` and run `data:build`. The build stops, on purpose, at everything it doesn't know: a new sentence about courses that can't be combined
   (`restrictions.ts`), a new kind of examination (`examination.ts`), a Swedish page that contradicts the English one. Read the page, then add the case and a test.
3. Then it stops at the rules: change `admission` and `url` in each `rules/*.json`. The check lists every quote, number and course code that is no longer on the page.
   It can't see a requirement that is **new**: read the headings Profiler, Examenskrav and Särskilda kurskrav on each page.
4. Each `look: do the prerequisites of X mean Y?` is a new pair for `buildsOn`: read the text, and add to `ONLY_IN` or `NOT_IN` (`prerequisites.ts`) when it means a subject.
   `look: do the next courses of X mean Y?` is the same for `continues`, with `NOT_NEXT`.
5. Run `data:check` and the tests, then read the diff.

Between terms, delete only the pages you want to read again: `en_program_*` and `program_*` for the plans, `*kurs_*` for the courses.

## `course-details.json`
What only a course's own page and the comparison need, by course code. Read it through `lib/course-details.ts`, on the server only.
- `outcomes`, `teaching` and `literature` are the page's own words, in Swedish where the English page has nothing: `swedish` lists those fields
  (in `courses.json` it does so for `content` and `prerequisites`). Empty or null: not stated.
- `buildsOn`: courses that the prerequisites name by code or exact name. A name that is also a subject ("Solid Mechanics") counts only where
  `ONLY_IN` says so, so the list is right rather than complete. Say "names this course as something to know before", never "required". `opens` is the other way.
- `continues` is "Supplementary courses", where the university itself says what to go on with: show it before `opens`. `text` is all it says, `ids` the ones in the catalogue.
- `alike` is ours, not the university's: the courses that share the most rare words in name, content and outcomes (`alike.ts`, `lib/course-terms.ts`).
  Pairs that can't count together are left out. A dull word on the site goes in one of the lists in `lib/course-terms.ts`.
- `hours` (in `courses.json`): scheduled hours are preliminary, and self-study is what is left of 26.7 hours per credit. 0 scheduled is what
  the page says, also where the course has lectures: say "none scheduled yet", never "no teaching".

## What to look at in the diff
- `programmes` and `leftOut`: is a programme gone, or can one now be planned?
- `credits`, `levelCode` and `excludes` of courses that were there before: they change what a finished plan is worth.
- `offerings`: a course that moved to another term, period or module.
- Courses that are gone: students have them in saved plans. Add each one to `removed-courses.json` by hand: its page says "The course is
  disused" and names the replacement, or the plans strike it through. A test stops you if a course there is back.

## Oddities in the source
- "Autonomus systems" (6CDDD) is misspelt on the page. The file keeps it, and `lib/catalogue.ts` corrects it when it is read.
- Two programmes (6CIII, 6CTMA) have two kinds of specialisation, and a student chooses one of each: names begin with "Specialization" or "Master Profile".
  6CIII has "Computer Science and Engineering" as both.
- `6*` is the credits of the whole course, printed once per period. Count it once.
- A master's programme's terms 1, 2, 3 are stored as 7, 8, 9: the same calendar terms.
- An exclusion often stands on only one of the two courses, or in one language. Look at the pair from both sides.
- Struck-through rows are courses that are not given. The build leaves them out, also when a rule still names them.
- "V" means elective in Swedish and voluntary in English. The file has the English letters: C, E, V and C/E.
- The syllabus and the plan can disagree. `remarks` in `rules/*.json` lists where.
- Theses (TQXX) are left out, but in four master's programmes a longer one starts before the last term.
