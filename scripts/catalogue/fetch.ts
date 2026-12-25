import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export const SOURCE = "https://studieinfo.liu.se";
export const CACHE_DIR = process.env.CATALOGUE_CACHE ?? ".cache/studieinfo";

const USER_AGENT = "Mozilla/5.0 (compatible; course-catalogue-builder/1.0)";
const DELAY_MS = 1600;
const MAX_SERVER_ERRORS = 3;

let lastFetch = 0;
let oldestPage = Number.POSITIVE_INFINITY;
let serverErrors = 0;

/** The day the oldest page in this build was downloaded, YYYY-MM-DD. */
export const fetchedOn = () => new Date(oldestPage).toLocaleDateString("sv-SE");

/**
 * One page at a time, at least 1.6 s apart, from the disk cache when it is there. Delete the cache folder to download again.
 * Returns null when the page does not exist, and stops the whole build when the site refuses or keeps failing.
 */
export async function getPage(url: string): Promise<string | null> {
  const file = path.join(
    CACHE_DIR,
    `${url.replace(/^\//, "").replace(/[^\w-]+/g, "_")}.html`
  );
  if (existsSync(file)) {
    oldestPage = Math.min(oldestPage, statSync(file).mtimeMs);
    return readFileSync(file, "utf8") || null;
  }

  if (process.env.CATALOGUE_OFFLINE) {
    throw new Error(`${url} is not in the cache, and CATALOGUE_OFFLINE is set`);
  }
  mkdirSync(CACHE_DIR, { recursive: true });
  for (;;) {
    await sleep(Math.max(0, lastFetch + DELAY_MS - Date.now()));
    const response = await fetch(SOURCE + url, {
      headers: { "User-Agent": USER_AGENT },
    });
    const body = await response.text();
    lastFetch = Date.now();
    if (response.status === 403 || response.status === 429) {
      throw new Error(`${response.status} for ${url}: the site says stop`);
    }
    if (response.status >= 500) {
      serverErrors += 1;
      if (serverErrors >= MAX_SERVER_ERRORS) {
        throw new Error(`${serverErrors} server errors, last ${url}`);
      }
      await sleep(DELAY_MS * 10);
      continue;
    }
    if (!(response.ok || response.status === 404)) {
      throw new Error(`${response.status} for ${url}`);
    }
    // An empty file in the cache means "this page does not exist".
    writeFileSync(file, response.ok ? body : "");
    oldestPage = Math.min(oldestPage, lastFetch);
    console.log(`${response.status} ${url}`);
    return response.ok ? body : null;
  }
}
