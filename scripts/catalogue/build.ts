import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { CourseDetails } from "@/lib/course-details";
import type { Catalogue, CatalogueCourse, StudyTerm } from "@/types/course";
import { findAlike } from "./alike";
import { toExamination } from "./examination";
import { fetchedOn, getPage, SOURCE } from "./fetch";
import { text as plainText, required } from "./html";
import {
  flatten,
  group,
  type PlannedRow,
  type Row,
  sorted,
  toOfferings,
  unique,
} from "./offerings";
import { type CoursePage, type OfferedRow, parseCourse } from "./parse-course";
import {
  notesOf,
  type PlanRow,
  parseAdmissions,
  parseProgramme,
} from "./parse-programme";
import {
  inSupplementary,
  type Named,
  namedCourses,
  refuseCircles,
} from "./prerequisites";
import { readRestrictions } from "./restrictions";

// Term 7 of the one and term 1 of the other are the same autumn
const ADMISSION = "HT 2024";
const MASTER_ADMISSION = "HT 2027";
/** Whoever was admitted last before this has finished, so nobody misses the programme. */
const RECENT = "HT 2023";
/** Closed programmes whose plan is another one's but for a few courses. */
const INSTEAD: Record<string, string> = {
  "6CIEI": "6CIII",
  "6CYYI": "6CYYY",
  "6METH": "6METO",
};
const TERMS = [7, 8, 9] as const;
const NO_MAIN_FIELD = "Inget huvudområde";

interface Pages {
  en: CoursePage;
  sv: CoursePage;
}

const mustGet = async (url: string) => {
  const html = await getPage(url);
  if (!html) {
    throw new Error(`${url} does not exist`);
  }
  return html;
};

/** Every five-year engineering programme and two-year master's programme of the faculty, with a page that lists its admissions. */
async function findProgrammes() {
  const engineering = await mustGet("/?Term=civilingenj%C3%B6r&Type=programme");
  const master = await mustGet("/en/?Term=master&Type=programme");
  return new Map(
    [
      ...[...engineering.matchAll(/\/program\/(6C[A-Z]{3})\//g)].map(
        ([, code]) => [code, `/en/program/${code}`] as const
      ),
      ...[...master.matchAll(/\/en\/program\/(6M[A-Z]{3})\/\d+/g)].map(
        ([url, code]) => [code, url] as const
      ),
    ].sort()
  );
}

async function readProgrammes() {
  const programmes: Catalogue["programmes"] = [];
  const leftOut: NonNullable<Catalogue["leftOut"]> = [];
  const rows: PlannedRow[] = [];
  /** Courses of years 1 to 3, which prerequisites name as well. */
  const early: Named[] = [];
  const terms = {} as Catalogue["terms"];

  for (const [code, page] of await findProgrammes()) {
    const master = code.startsWith("6M");
    const wanted = master ? MASTER_ADMISSION : ADMISSION;
    const html = await mustGet(page);
    const admissions = parseAdmissions(html);
    const leaveOut = async (reason: string) => {
      const name = (text: string) =>
        required(/<h1>([\s\S]*?),\s*\d+\s*(?:credits|hp)/, text, code)[1];
      const swedish = await mustGet(admissions[0].url.replace("/en/", "/"));
      leftOut.push({
        code,
        name: plainText(name(html)),
        nameSv: plainText(name(swedish)),
        reason,
        ...(INSTEAD[code] && { insteadOf: INSTEAD[code] }),
      });
    };
    const plans = admissions.filter((plan) => plan.admission === wanted);
    if (plans.length > 1) {
      throw new Error(`${code} has several plans for ${wanted}`);
    }
    if (plans.length === 0) {
      const newest = admissions[0].admission;
      const first = admissions.at(-1)?.admission;
      if (newest >= RECENT) {
        await leaveOut(
          newest < wanted
            ? `The newest plan published is for students admitted ${newest}.`
            : `The first students were admitted ${first} and reach term 7 in ${first?.replace(/\d+/, (year) => String(Number(year) + 3))}.`
        );
      }
      continue;
    }
    const [{ url }] = plans;
    const plan = parseProgramme(await mustGet(url));
    const swedish = parseProgramme(await mustGet(url.replace("/en/", "/")));
    if (plan.code !== code || plan.admission !== wanted) {
      throw new Error(`${url} is the plan for ${plan.code} ${plan.admission}`);
    }
    if (TERMS.some((term) => !plan.terms[term])) {
      await leaveOut(
        `The plan for ${wanted} has only ${Object.values(plan.terms)
          .map((term) => term.toLowerCase())
          .join(" and ")} so far.`
      );
      continue;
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
      kind: master ? "master" : "civilingenjör",
      admission: wanted,
      specialisations: plan.specialisations.map((one) => ({
        ...one,
        nameSv: swedish.specialisations.find(
          ({ code: own }) => own === one.code
        )?.name,
      })),
      url: SOURCE + url,
    });
    early.push(
      ...[...plan.rows, ...swedish.rows]
        .filter(({ term }) => term < TERMS[0])
        .map((row) => ({ code: row.code, names: [row.name] }))
    );
    const place = (row: PlanRow) =>
      [row.code, row.term, row.period, row.specialisation].join();
    const swedishNotes = new Map(
      swedish.rows.map((row) => [place(row), row.notes])
    );
    for (const row of plan.rows) {
      if (TERMS.includes(row.term as StudyTerm)) {
        rows.push({
          ...row,
          notes: notesOf(row.notes, swedishNotes.get(place(row)) ?? []),
          programme: code,
          term: row.term as StudyTerm,
        });
      }
    }
  }
  return { early, leftOut, programmes, rows, terms };
}

/** "Linköping, Valla" is Linköping. A course without a place is "Distans", as in saved plans. */
const cityOf = (campus: string) =>
  /^(?:Distance|Ortsoberoende)(?:,|$)/.test(campus)
    ? "Distans"
    : campus.split(",")[0];

const seasonOf = (term: number) => (term === 8 ? "Spring" : "Autumn");

/** Where and when a course is given: the page shows one season, so the other one is read when a plan needs it. */
async function readOffered(
  { editions, offered }: CoursePage,
  rows: PlannedRow[]
) {
  const found = [...offered];
  for (const season of unique(rows.map((row) => seasonOf(row.term)))) {
    const other = editions.find((url) =>
      url.includes(season === "Spring" ? "/vt-" : "/ht-")
    );
    if (other && !offered.some((row) => row.term.includes(season))) {
      found.push(...parseCourse(await mustGet(other)).offered);
    }
  }
  return found;
}

/** Both languages of a course page. They must agree on everything that isn't language. */
async function readCourse(code: string): Promise<Pages> {
  const en = parseCourse(await mustGet(`/en/kurs/${code}`));
  const sv = parseCourse(await mustGet(`/kurs/${code}`));
  const facts = ({
    credits,
    edition,
    hours,
    level,
    mainFields,
    modules,
    offered,
  }: CoursePage) =>
    JSON.stringify([
      credits,
      edition,
      hours,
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
function campusOf(row: PlannedRow, everything: OfferedRow[]): string {
  const inSeason = everything.filter(({ term }) =>
    term.includes(seasonOf(row.term))
  );
  const offered = inSeason.length > 0 ? inSeason : everything;
  const cities = (rows: OfferedRow[]) =>
    unique(rows.map(({ campus }) => cityOf(campus)).filter(Boolean));
  const all = cities(offered);
  const own = offered.filter(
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

/** TMHL63 is in Swedish in the third year and in English later, so only the years of this catalogue count. */
function languageOf({ code, offered }: CoursePage): string {
  const [language, ...others] = unique(
    offered
      .filter(
        ({ programme, term }) =>
          /^6M/.test(programme) ||
          (/^6C/.test(programme) && Number.parseInt(term, 10) >= TERMS[0])
      )
      .map((row) => row.language)
      .filter(Boolean)
  );
  if (others.length > 0) {
    throw new Error(`${code} is in ${language} and ${others.join(", ")}`);
  }
  return language ?? "";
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
  // TDDE10's English page leaves out one of the courses that it can't be combined with
  const onlyInSwedish =
    (svNotice.includes("Ej generellt valbar") &&
      !enNotice.includes("Not generically selectable")) ||
    restrictions[1].excludes.some(
      (other) => svNotice.includes(other) && !enNotice.includes(other)
    );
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
      rows
        .filter((row) => offerings.some(({ term }) => term === row.term))
        .map(({ ecv, programme, specialisation, term }) => [
          [programme, term, specialisation].join(),
          { code: programme, ecv, specialisation, term },
        ])
    ).values(),
  ];
  const own = programmes.filter((programme) =>
    inProgrammes.some((entry) => entry.code === programme.code)
  );
  const swedish = (["content", "prerequisites"] as const).filter(
    (field) => !en[field] && sv[field]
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
    hours: en.hours,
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
      planNotes: notes.map(([text, found]) => {
        const programmes = unique(found.map(({ row }) => row.programme));
        const places = (some: Row[]) =>
          new Map(
            some.map(({ programme, specialisation, term }) => [
              [programme, specialisation, term].join(),
              { programme, specialisation, term },
            ])
          );
        const standsOn = places(found.map(({ row }) => row));
        const all = places(
          rows.filter((row) => programmes.includes(row.programme))
        );
        return {
          programmes,
          text,
          ...(standsOn.size < all.size && { standsOn: [...standsOn.values()] }),
        };
      }),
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
    ...(languageOf(en) && { language: languageOf(en) }),
    examination: toExamination(en.modules),
    modules: en.modules.map((module, index) => ({
      ...module,
      name:
        module.name === "Translation is not available"
          ? sv.modules[index].name
          : module.name,
    })),
    ...((en.entryRequirements || sv.entryRequirements) && {
      entryRequirements: en.entryRequirements || sv.entryRequirements,
    }),
    // Where the English page leaves the text out, the Swedish one is better than nothing
    prerequisites: en.prerequisites || sv.prerequisites,
    content: en.content || sv.content,
    ...(specificInformation && { specificInformation }),
    ...(swedish.length > 0 && { swedish }),
    url: `${SOURCE}/en/kurs/${code}`,
  };
}

const DETAILS = "data/course-details.json";

/** What only the course page and the comparison show, in a file of its own. */
function toDetails(
  courses: CatalogueCourse[],
  pages: Map<string, Pages>,
  early: Named[]
): Record<string, CourseDetails> {
  const both = (code: string) => Object.values(pages.get(code) as Pages);
  const known = [
    ...early,
    ...courses.map(({ id, name, nameSv }) => ({
      code: id,
      names: [name, nameSv ?? name],
    })),
  ];
  const ids = new Set(courses.map(({ id }) => id));
  const buildsOn = new Map(
    courses.map(({ id }) => [
      id,
      namedCourses(
        id,
        both(id).map(({ prerequisites }) => prerequisites),
        known,
        ids
      ),
    ])
  );
  refuseCircles(buildsOn);
  // Where the English page leaves something out, the Swedish one is better than nothing
  const has = {
    // TMHL22 ends with "Solid Mechanics, advance level:" and only the Swedish page goes on with the list
    continues: ({ continues }: CoursePage) =>
      Boolean(continues) && !continues.endsWith(":"),
    literature: ({ literature }: CoursePage) => literature.length > 0,
    outcomes: ({ outcomes }: CoursePage) =>
      Boolean(outcomes.intro) || outcomes.points.length > 0,
    teaching: ({ teaching }: CoursePage) => Boolean(teaching),
  };
  const alike = findAlike(
    // English and Swedish words are never the same, so a Swedish text is close to nothing
    courses
      .filter(({ id }) => pages.get(id)?.en.content)
      .map((course) => ({
        ...course,
        outcomes: pages.get(course.id)?.en.outcomes,
      }))
  );
  return Object.fromEntries(
    courses.map(({ id }) => {
      const [en, sv] = both(id);
      const swedish = (
        ["outcomes", "teaching", "literature", "continues"] as const
      ).filter((field) => !has[field](en) && has[field](sv));
      const from = (field: keyof typeof has) =>
        swedish.includes(field) ? sv : en;
      return [
        id,
        {
          outcomes: from("outcomes").outcomes,
          teaching: from("teaching").teaching || null,
          literature: from("literature").literature,
          ...(swedish.length > 0 && { swedish }),
          buildsOn: buildsOn.get(id) ?? [],
          continues: {
            ids: namedCourses(
              id,
              [en.continues, sv.continues],
              known,
              ids,
              inSupplementary
            ),
            text: from("continues").continues,
          },
          opens: courses
            .filter((other) => buildsOn.get(other.id)?.includes(id))
            .map((other) => other.id),
          alike: alike.get(id) ?? [],
        },
      ];
    })
  );
}

/** A name in a prerequisite can be a subject, so a person reads every pair that wasn't there the last time. */
function showNewPairs(details: Record<string, CourseDetails>) {
  const before: Record<string, CourseDetails> = JSON.parse(
    readFileSync(DETAILS, "utf8")
  );
  for (const [id, { buildsOn, continues }] of Object.entries(details)) {
    for (const other of buildsOn) {
      if (!before[id]?.buildsOn.includes(other)) {
        console.log(`  look: do the prerequisites of ${id} mean ${other}?`);
      }
    }
    for (const other of continues.ids) {
      if (!before[id]?.continues?.ids.includes(other)) {
        console.log(`  look: do the next courses of ${id} mean ${other}?`);
      }
    }
  }
}

const { early, leftOut, programmes, rows, terms } = await readProgrammes();
const allPages = new Map<string, Pages>();
const courses: CatalogueCourse[] = [];
/** Theses. Most are in the term after these; in four master's programmes a longer one starts earlier. */
const THESIS = /^TQXX/;
for (const [code, own] of group(
  rows.filter((row) => !(row.cancelled || THESIS.test(row.code))),
  (row) => row.code
)) {
  const pages = await readCourse(code);
  allPages.set(code, pages);
  if (pages.en.disused) {
    console.log(`  look: ${code} is in a plan, but: ${pages.en.disused}`);
  }
  const offered = await readOffered(pages.en, own);
  courses.push(
    toCourse(
      own.map((row) => ({ ...row, campus: campusOf(row, offered) })),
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
  leftOut,
  courses,
};
mkdirSync("data", { recursive: true });
writeFileSync("data/courses.json", `${JSON.stringify(catalogue, null, 1)}\n`);
const details = toDetails(courses, allPages, early);
showNewPairs(details);
writeFileSync(DETAILS, `${JSON.stringify(details, null, 1)}\n`);
console.log(
  `${courses.length} courses, ${programmes.length} programmes, ${leftOut.length} left out`
);
