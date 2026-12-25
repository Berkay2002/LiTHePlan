import { mkdirSync, writeFileSync } from "node:fs";
import type {
  Catalogue,
  CatalogueCourse,
  Offering,
  StudyTerm,
} from "@/types/course";
import { fetchedOn, getPage, SOURCE } from "./fetch";
import { required } from "./html";
import {
  type PlanRow,
  parseAdmissions,
  parseProgramme,
} from "./parse-programme";

const ADMISSION = "HT 2024";
const TERMS = [7, 8, 9] as const;

type Row = PlanRow & { campus: string; programme: string; term: StudyTerm };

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
  const rows: Row[] = [];
  const names = new Map<string, string>();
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
    for (const row of swedish.rows) {
      names.set(row.code, row.name);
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
        rows.push({
          ...row,
          // shortcut: the plan only names the programme's campus, replaced by the course page's own table next
          campus: row.code.startsWith("TN")
            ? "Norrköping"
            : row.code === "TSBK38"
              ? plan.campus
              : "Linköping",
          programme: code,
          term: row.term as StudyTerm,
        });
      }
    }
  }
  return { names, programmes, rows, terms };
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
  names: Map<string, string>,
  programmes: Catalogue["programmes"]
): CatalogueCourse {
  const [{ code, credits, level, name, split }] = rows;
  for (const row of rows) {
    if (row.credits !== credits || row.level !== level || row.split !== split) {
      throw new Error(`${code}: programmes disagree on credits, level or pace`);
    }
  }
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
    nameSv: required(/.+/, names.get(code) ?? "", `${code} in Swedish`)[0],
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
    excludes: [],
    examination: [],
    huvudomraden: [],
    modules: [],
    url: `${SOURCE}/en/kurs/${code}`,
  };
}

const { names, programmes, rows, terms } = await readProgrammes();
const courses = [
  ...group(
    rows.filter((row) => !row.cancelled),
    (row) => row.code
  ).values(),
]
  .map((own) => toCourse(own, names, programmes))
  .sort((a, b) => (a.id < b.id ? -1 : 1));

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
