import { mkdirSync, writeFileSync } from "node:fs";
import type {
  Catalogue,
  CatalogueCourse,
  Offering,
  StudyTerm,
} from "@/types/course";
import { toExamination } from "./examination";
import { fetchedOn, getPage, SOURCE } from "./fetch";
import { required } from "./html";
import { type CoursePage, parseCourse } from "./parse-course";
import {
  type PlanRow,
  parseAdmissions,
  parseProgramme,
} from "./parse-programme";
import { readRestrictions } from "./restrictions";

const ADMISSION = "HT 2024";
const TERMS = [7, 8, 9] as const;
const NO_MAIN_FIELD = "Inget huvudområde";

type PlannedRow = PlanRow & { programme: string; term: StudyTerm };
type Row = PlannedRow & { campus: string };
interface Pages {
  en: CoursePage;
  sv: CoursePage;
}

const unique = <T>(values: T[]) => [...new Set(values)];
const sorted = <T>(values: Iterable<T>) => [...values].sort();

const mustGet = async (url: string) => {
  const html = await getPage(url);
  if (!html) {
    throw new Error(`${url} does not exist`);
  }
  return html;
};

function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  }
  return groups;
}

async function readProgrammes() {
  const search = await mustGet("/?Term=civilingenj%C3%B6r&Type=programme");
  const codes = sorted(
    unique([...search.matchAll(/\/program\/(6C[A-Z]{3})\//g)].map((m) => m[1]))
  );
  const programmes: Catalogue["programmes"] = [];
  const rows: PlannedRow[] = [];
  const terms = {} as Catalogue["terms"];

  for (const code of codes) {
    const admissions = parseAdmissions(await mustGet(`/en/program/${code}`));
    const plans = admissions.filter((plan) => plan.admission === ADMISSION);
    if (plans.length > 1) {
      throw new Error(`${code} has several plans for ${ADMISSION}`);
    }
    if (plans.length === 0) {
      console.log(`${code}: nobody was admitted ${ADMISSION}`);
      continue;
    }
    const [{ url }] = plans;
    const plan = parseProgramme(await mustGet(url));
    const swedish = parseProgramme(await mustGet(url.replace("/en/", "/")));
    if (plan.code !== code || plan.admission !== ADMISSION) {
      throw new Error(`${url} is the plan for ${plan.code} ${plan.admission}`);
    }

    // The two languages must say the same thing about everything except names and notes. Their row order differs.
    const facts = (all: PlanRow[]) =>
      sorted(
        all.map(({ link, name, notes, ...rest }) => JSON.stringify(rest))
      ).join();
    if (facts(plan.rows) !== facts(swedish.rows)) {
      throw new Error(`${code}: the English and Swedish plans differ`);
    }

    for (const term of TERMS) {
      if (terms[term] && terms[term] !== plan.terms[term]) {
        throw new Error(`${code}: term ${term} is ${plan.terms[term]}`);
      }
      terms[term] = plan.terms[term];
    }
    programmes.push({
      code,
      name: plan.name,
      nameSv: swedish.name,
      specialisations: plan.specialisations,
      url: SOURCE + url,
    });
    for (const row of plan.rows) {
      if (TERMS.includes(row.term as StudyTerm)) {
        rows.push({ ...row, programme: code, term: row.term as StudyTerm });
      }
    }
  }
  return { programmes, rows, terms };
}

/** "Linköping, Valla" is Linköping. A course without a place is "Distans", as in saved plans. */
const cityOf = (campus: string) =>
  /^(?:Distance|Ortsoberoende)$/.test(campus)
    ? "Distans"
    : campus.split(",")[0];

/** Both languages of a course page. They must agree on everything that isn't language. */
async function readCourse(code: string): Promise<Pages> {
  const en = parseCourse(await mustGet(`/en/kurs/${code}`));
  const sv = parseCourse(await mustGet(`/kurs/${code}`));
  const facts = ({
    credits,
    edition,
    level,
    mainFields,
    modules,
    offered,
  }: CoursePage) =>
    JSON.stringify([
      credits,
      edition,
      level,
      mainFields.length,
      modules.map((module) => [module.code, module.credits, module.grading]),
      sorted(
        offered.map((row) =>
          [
            row.plan,
            row.term.slice(0, 2),
            row.period,
            row.block,
            cityOf(row.campus),
          ].join()
        )
      ),
    ]);
  if (en.code !== code || facts(en) !== facts(sv)) {
    throw new Error(`${code}: the English and Swedish pages differ`);
  }
  return { en, sv };
}

/** The plans don't say where a course is given, the course page does: per programme and period when it varies. */
function campusOf(row: PlannedRow, page: CoursePage): string {
  const cities = (rows: CoursePage["offered"]) =>
    unique(rows.map(({ campus }) => cityOf(campus)).filter(Boolean));
  const all = cities(page.offered);
  const own = page.offered.filter(
    ({ period, programme }) =>
      programme === row.programme &&
      period.split(", ").includes(String(row.period))
  );
  const [city, ...others] = all.length > 1 ? cities(own) : all;
  if (!city || others.length > 0) {
    throw new Error(
      `${row.code} in ${row.programme}: campus is ${all.join(" or ") || "missing"}`
    );
  }
  return city;
}

/** One offering per occasion: rows with "*" are one course over both periods, rows without are one occasion each. */
function toOfferings(rows: Row[]): Offering[] {
  const occasions = new Map<
    string,
    { offering: Offering; programmes: Set<string> }
  >();
  const plans = group(rows, (row) =>
    [row.programme, row.specialisation, row.term].join()
  );
  for (const plan of plans.values()) {
    for (const occasion of plan[0].split ? [plan] : plan.map((row) => [row])) {
      const [{ campus, code, programme, split, term }] = occasion;
      const periods = Object.fromEntries(
        occasion.map((row) => [row.period, row.blocks])
      );
      if (split && !(periods[1] && periods[2] && occasion.length === 2)) {
        throw new Error(`${code}: "*" in term ${term}, but not both periods`);
      }
      const key = JSON.stringify([term, campus, periods]);
      const known = occasions.get(key) ?? {
        offering: { campus, periods, term },
        programmes: new Set(),
      };
      known.programmes.add(programme);
      occasions.set(key, known);
    }
  }
  const all = [...occasions.values()];
  return all
    .sort(
      (a, b) =>
        a.offering.term - b.offering.term ||
        b.programmes.size - a.programmes.size ||
        JSON.stringify(a.offering).localeCompare(JSON.stringify(b.offering))
    )
    .map(({ offering, programmes }) =>
      all.filter((other) => other.offering.term === offering.term).length > 1
        ? { ...offering, programmes: sorted(programmes) }
        : offering
    );
}

/** The old, flat fields. Enough for lists and filters; a plan must read `offerings`. */
function flatten(offerings: Offering[], split: boolean) {
  const period = sorted(
    unique(offerings.flatMap((offering) => Object.keys(offering.periods)))
  );
  const [first] = offerings;
  // Through both periods: one module per period, by position, "-" for not timetabled (as in saved plans).
  const perPeriod = [first.periods[1], first.periods[2]].map((blocks) =>
    String(blocks?.[0] ?? "-")
  );
  const block = split
    ? perPeriod.filter(() => perPeriod.some((value) => value !== "-"))
    : sorted(
        unique(
          offerings.flatMap((offering) =>
            Object.values(offering.periods).flat().map(String)
          )
        )
      );
  return {
    block,
    campus: first.campus as CatalogueCourse["campus"],
    pace: split ? ("50%" as const) : ("100%" as const),
    period,
    term: unique(offerings.map((offering) => String(offering.term))),
  };
}

function toCourse(
  rows: Row[],
  { en, sv }: Pages,
  programmes: Catalogue["programmes"]
): CatalogueCourse {
  const [{ code, credits, level, name, split }] = rows;
  for (const row of rows) {
    if (row.credits !== credits || row.level !== level || row.split !== split) {
      throw new Error(`${code}: programmes disagree on credits, level or pace`);
    }
  }
  if (en.credits !== credits || en.level !== level) {
    throw new Error(`${code}: the page and the plans disagree`);
  }
  // Exclusions are often written on only one of the two pages, so both count
  const restrictions = [en, sv].map(readRestrictions);
  const unknown = restrictions.flatMap((one) => one.unknown);
  if (unknown.length > 0) {
    throw new Error(`${code}: what does this mean? ${unknown.join(" | ")}`);
  }
  const enNotice = en.sections["Specific information"] ?? "";
  const svNotice = sv.sections["Särskild information"] ?? "";
  // TRTE18 says only in Swedish that it can't be chosen freely from semester 7
  const onlyInSwedish =
    svNotice.includes("Ej generellt valbar") &&
    !enNotice.includes("Not generically selectable");
  const specificInformation = onlyInSwedish
    ? [enNotice, svNotice].filter(Boolean).join("\n")
    : enNotice || svNotice;
  const excludes = sorted(unique(restrictions.flatMap((one) => one.excludes)));
  // TATA55 and TATA74 are coordinated by a note in the plans only
  const planText = rows.flatMap((row) => row.notes).join("\n");
  const fromPlans = readRestrictions({
    code,
    sections: { "Specific information": planText },
  });
  const coordinatedWith = sorted(
    unique([...restrictions, fromPlans].flatMap((one) => one.coordinatedWith))
  );
  const offerings = toOfferings(rows);
  const inProgrammes = [
    ...new Map(
      rows.map(({ ecv, programme, specialisation, term }) => [
        [programme, term, specialisation].join(),
        { code: programme, ecv, specialisation, term },
      ])
    ).values(),
  ];
  const own = programmes.filter((programme) =>
    inProgrammes.some((entry) => entry.code === programme.code)
  );
  const notes = [
    ...group(
      rows.flatMap((row) => row.notes.map((text) => ({ row, text }))),
      (note) => note.text
    ),
  ];

  return {
    id: code,
    name,
    nameSv: required(/.+/, sv.name, `${code} in Swedish`)[0],
    credits,
    level: level.startsWith("A") ? "avancerad nivå" : "grundnivå",
    levelCode: level,
    ...flatten(offerings, split),
    offerings,
    inProgrammes,
    programs: own.map((programme) => programme.name),
    orientations: unique(
      own.flatMap((programme) =>
        programme.specialisations
          .filter((one) =>
            inProgrammes.some(
              (entry) =>
                entry.code === programme.code &&
                entry.specialisation === one.code
            )
          )
          .map((one) => one.name)
      )
    ),
    ...(notes.length > 0 && {
      planNotes: notes.map(([text, found]) => ({
        programmes: unique(found.map(({ row }) => row.programme)),
        text,
      })),
    }),
    excludes,
    ...(coordinatedWith.length > 0 && { coordinatedWith }),
    // The old wording: saved plans and older code read the codes out of it
    notes:
      excludes.length > 0
        ? `The course may not be included in a degree together with: ${excludes.join(", ")}`
        : null,
    huvudomraden: sv.mainFields.filter((field) => field !== NO_MAIN_FIELD),
    huvudomrade: sv.mainFields.join(", "),
    examinator: en.examiner || null,
    studierektor: en.director || null,
    examination: toExamination(en.modules),
    modules: en.modules,
    // Where the English page leaves the text out, the Swedish one is better than nothing
    prerequisites: en.prerequisites || sv.prerequisites,
    content: en.content || sv.content,
    ...(specificInformation && { specificInformation }),
    url: `${SOURCE}/en/kurs/${code}`,
  };
}

const { programmes, rows, terms } = await readProgrammes();
const courses: CatalogueCourse[] = [];
for (const [code, own] of group(
  rows.filter((row) => !row.cancelled),
  (row) => row.code
)) {
  const pages = await readCourse(code);
  courses.push(
    toCourse(
      own.map((row) => ({ ...row, campus: campusOf(row, pages.en) })),
      pages,
      programmes
    )
  );
}
courses.sort((a, b) => (a.id < b.id ? -1 : 1));

const catalogue: Catalogue = {
  source: SOURCE,
  builtAt: fetchedOn(),
  admission: ADMISSION,
  terms,
  programmes,
  courses,
};
mkdirSync("data", { recursive: true });
writeFileSync("data/courses.json", `${JSON.stringify(catalogue, null, 1)}\n`);
console.log(`${courses.length} courses, ${programmes.length} programmes`);
