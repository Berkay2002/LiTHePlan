import { readFileSync, writeFileSync } from "node:fs";
import type { Catalogue } from "@/types/course";
import type {
  ProgrammeRule,
  ProgrammeRules,
  RuleSource,
} from "@/types/programme-rules";
import { getPage, SOURCE } from "./fetch";
import { text } from "./html";
import { type PlanRow, parseProgramme } from "./parse-programme";

const NUMBER_WORDS = [
  "noll",
  "en|ett|antingen",
  "två",
  "tre",
  "fyra",
  "fem",
  "sex",
];

// Tags become spaces in some places and nothing in others, so spaces are left out of the comparison.
// So are hyphens: the source writes both "Fordons-framdrivningssystem" and "Fordonsframdrivningssystem".
const squeeze = (value: string) => value.replace(/[\s-]+/g, "").toLowerCase();

const says = (words: string, amount: number) =>
  new RegExp(`(?<![\\d,.])${String(amount).replace(".", "[.,]")}(?!\\d)`).test(
    words
  ) ||
  new RegExp(
    `(?<!\\p{L})(${NUMBER_WORDS[amount] ?? "\\b\\B"})(?!\\p{L})`,
    "iu"
  ).test(words);

/** Everything in a rule that its own words, or the plan's marks, don't say. */
function problems(rule: ProgrammeRule, page: string, rows: PlanRow[]) {
  const found: string[] = [];
  let from = 0;
  for (const part of rule.sv.split(" … ")) {
    const at = page.indexOf(squeeze(part), from);
    if (at < 0) {
      found.push(`not on the page (in this order): "${part}"`);
    } else {
      from = at + squeeze(part).length;
    }
  }
  if (!page.includes(squeeze(rule.heading))) {
    found.push(`no heading "${rule.heading}"`);
  }
  for (const amount of [
    rule.minCredits,
    rule.minAdvancedCredits,
    rule.minElectiveCredits,
    rule.maxCredits,
    rule.choose,
  ]) {
    if (amount !== undefined && !says(rule.sv, amount)) {
      found.push(`the words don't say ${amount}`);
    }
  }
  for (const field of rule.mainFields ?? []) {
    if (!page.includes(squeeze(field))) {
      found.push(`no huvudområde "${field}"`);
    }
  }
  const own = rows.filter(
    (row) =>
      !rule.specialisations ||
      rule.specialisations.includes(row.specialisation ?? "")
  );
  for (const one of rule.specialisations ?? []) {
    if (!rows.some((row) => row.specialisation === one)) {
      found.push(`no specialisation ${one} in the plan`);
    }
  }
  for (const code of rule.courses ?? []) {
    const names = rows.filter((row) => row.code === code);
    const named =
      rule.sv.includes(code) ||
      names.some((row) => squeeze(rule.sv).includes(squeeze(row.name)));
    // O/V in Swedish is C/E in both languages here.
    const marked =
      /o\s*\/\s*v/i.test(rule.sv) &&
      own.some((row) => row.code === code && row.ecv === "C/E");
    if (!(named || marked)) {
      found.push(`${code} is neither named nor marked O/V`);
    }
  }
  if (/o\s*\/\s*v/i.test(rule.sv) && rule.courses) {
    const left = own
      .filter((row) => row.ecv === "C/E" && !rule.courses?.includes(row.code))
      .map((row) => `${row.code} (term ${row.term}, ${row.specialisation})`);
    if (left.length > 0) {
      console.log(`  look: also marked O/V: ${[...new Set(left)].join(", ")}`);
    }
  }
  return found;
}

async function mustGet(url: string) {
  const html = await getPage(url.replace(SOURCE, ""));
  if (!html) {
    throw new Error(`${url} does not exist`);
  }
  return html;
}

/** Reads `data/rules/<code>.json` and stops unless every word, number and code in it stands on the cached page. */
export async function readRules(code: string): Promise<RuleSource> {
  const source: RuleSource = JSON.parse(
    readFileSync(`data/rules/${code}.json`, "utf8")
  );
  const html = await mustGet(source.url);
  const plan = parseProgramme(html);
  if (plan.code !== source.programme || plan.admission !== source.admission) {
    throw new Error(`${source.url} is ${plan.code} ${plan.admission}`);
  }
  const page = squeeze(text(html));
  const errors: string[] = [];
  for (const [index, rule] of source.rules.entries()) {
    const own = rule.url ? squeeze(text(await mustGet(rule.url))) : page;
    errors.push(
      ...problems(rule, own, plan.rows).map(
        (problem) => `${code} rule ${index} (${rule.kind}): ${problem}`
      )
    );
  }
  for (const field of source.mainFields) {
    if (!page.includes(squeeze(field))) {
      errors.push(`${code}: no huvudområde "${field}"`);
    }
  }
  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  return source;
}

if (import.meta.main) {
  const only = process.argv.slice(2);
  if (only.length > 0) {
    for (const code of only) {
      const { rules } = await readRules(code);
      console.log(`${code}: ${rules.length} rules, all on the page`);
    }
  } else {
    const catalogue: Catalogue = JSON.parse(
      readFileSync("data/courses.json", "utf8")
    );
    const marked = (programme: string, profile: string, ecv: string) =>
      catalogue.courses
        .filter((course) =>
          course.inProgrammes.some(
            (entry) =>
              entry.code === programme &&
              entry.specialisation === profile &&
              entry.ecv === ecv
          )
        )
        .map((course) => course.id);
    const programmes: ProgrammeRules["programmes"] = [];
    for (const {
      admission,
      code,
      specialisations,
      url,
    } of catalogue.programmes) {
      const source = await readRules(code);
      if (source.url.replace("/en/", "/") !== url.replace("/en/", "/")) {
        throw new Error(
          `${code}: rules from ${source.url}, courses from ${url}`
        );
      }
      const english = parseProgramme(await mustGet(url)).rows;
      const swedish = parseProgramme(
        await mustGet(url.replace("/en/", "/"))
      ).rows;
      const notGiven = english
        .filter(
          (row) =>
            row.cancelled &&
            row.ecv.startsWith("C") &&
            row.term >= 7 &&
            row.term <= 9
        )
        // Once, though a course over both periods has two rows
        .filter(
          (row, index, all) =>
            all.findIndex(
              (other) =>
                other.code === row.code &&
                other.term === row.term &&
                other.specialisation === row.specialisation
            ) === index
        )
        .map(({ code: course, ecv, name, specialisation, term }) => ({
          code: course,
          ecv,
          name,
          nameSv: swedish.find((row) => row.code === course)?.name ?? name,
          specialisation,
          term,
        }));
      programmes.push({
        admission: admission ?? catalogue.admission,
        code,
        mainFields: source.mainFields,
        ...(notGiven.length > 0 && { notGiven }),
        profiles: specialisations.map((one) => ({
          ...one,
          compulsory: marked(code, one.code, "C"),
          oneOf: marked(code, one.code, "C/E"),
        })),
        rules: source.rules,
        url: source.url,
      });
    }
    const common = async (file: string) => {
      const { rules, url } = await readRules(file);
      return { rules, url };
    };
    const all: ProgrammeRules = {
      builtAt: catalogue.builtAt,
      common: {
        civilingenjör: await common("common"),
        master: await common("common-master"),
      },
      programmes,
    };
    writeFileSync(
      "data/programme-rules.json",
      `${JSON.stringify(all, null, 1)}\n`
    );
    console.log(
      `${programmes.flatMap(({ rules }) => rules).length} rules, ${programmes.length} programmes`
    );
  }
}
