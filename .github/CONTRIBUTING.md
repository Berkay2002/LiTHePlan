# Contributing

Thank you for helping. Students plan a degree with this site, so right course data and right sums come before everything else.

- **A course is wrong?** Open an issue with its code and a link to its page on studieinfo.liu.se. The data is built from those pages, so don't edit `data/courses.json` by hand.
- **A larger change?** Open an issue first, so that nobody works in vain.

## Send a change

1. Set the project up as the [README](../README.md) says. You need no keys: without settings the site runs without accounts.
2. Make a branch, and keep the change to one thing.
3. Run `bun run check`, `bun run typecheck`, `bun run test` and `bun run test:e2e`.
4. Open a pull request that says what changes for a student. Add a picture if something looks different.

## Worth knowing

- Everything a visitor does without an account must work without a database.
- Plans that earlier versions saved in a browser must still open. `tests/fixtures/saved-plans` holds one of each kind; add one if you change what is saved.
- The Swedish terms stay as they are: hp, grundnivå, avancerad nivå, huvudområde.
- Never test against a real database. `tests/helpers/supabase-standin.ts` stands in for it.
