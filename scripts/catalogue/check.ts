import { readFileSync } from "node:fs";
import type { CourseDetails } from "@/lib/course-details";
import type { Catalogue, CatalogueCourse } from "@/types/course";

const CODE = /^[A-ZÅÄÖ]{3,4}\d{2,3}$/;
const LEVELS = {
  "avancerad nivå": /^A(1N|1F|1E|1X|2E|2X|XX)$/,
  grundnivå: /^G(1N|1F|1E|1X|2F|2E|2X|XX)$/,
};
/** The university's own pages have no course content for these, in either language. */
const WITHOUT_CONTENT = ["TSBK38"];
const CAMPUSES = ["Linköping", "Norrköping", "Distans"];

/** 40 hours a week for 1.5 hp: every course's hours add up to this per hp, rounded. */
const HOURS_PER_CREDIT = 1600 / 60;

const repeated = (values: string[]) =>
  values.filter((value, index) => values.indexOf(value) !== index);

function courseProblems(
  course: CatalogueCourse,
  programmeCodes: Set<string>
): string[] {
  const missing = (["id", "name", "nameSv", "url", "content"] as const).filter(
    (field) =>
      !(
        course[field] ||
        (field === "content" && WITHOUT_CONTENT.includes(course.id))
      )
  );
  const offerings = course.offerings ?? [];
  const rules: [boolean, string][] = [
    [missing.length === 0, `${missing.join(", ")} missing`],
    [CODE.test(course.id), "strange course code"],
    [
      Number.isFinite(course.credits) && course.credits > 0,
      `credits are ${course.credits}`,
    ],
    [
      Boolean(LEVELS[course.level]?.test(course.levelCode)),
      `level is ${course.level} ${course.levelCode}`,
    ],
    [offerings.length > 0, "never offered"],
    [
      offerings.every(
        ({ campus, periods, term }) =>
          [7, 8, 9].includes(term) &&
          CAMPUSES.includes(campus) &&
          Object.keys(periods).length > 0 &&
          Object.entries(periods).every(
            ([period, blocks]) =>
              ["1", "2"].includes(period) &&
              blocks.every((block) => [1, 2, 3, 4].includes(block))
          )
      ),
      "an offering with a strange term, campus, period or module",
    ],
    [
      course.inProgrammes.length > 0 &&
        course.inProgrammes.every(({ code }) => programmeCodes.has(code)),
      "in no known programme",
    ],
    [
      course.excludes.every((code) => CODE.test(code) && code !== course.id) &&
        repeated(course.excludes).length === 0,
      `strange exclusions: ${course.excludes.join(", ")}`,
    ],
    [
      course.modules.length > 0 &&
        course.modules.every(
          ({ code, credits, name }) => code && name && Number.isFinite(credits)
        ),
      "examination modules missing or without credits",
    ],
    [
      course.hours?.scheduled == null ||
        course.hours.self == null ||
        Math.abs(
          course.hours.scheduled +
            course.hours.self -
            course.credits * HOURS_PER_CREDIT
        ) <= 1,
      `${course.hours?.scheduled} + ${course.hours?.self} hours don't fit ${course.credits} credits`,
    ],
  ];
  return rules
    .filter(([fine]) => !fine)
    .map(([, problem]) => `${course.id}: ${problem}`);
}

/** Everything that would make the file wrong to publish; an empty list means it can be used. */
export function findProblems({ courses, programmes }: Catalogue): string[] {
  const codes = new Set(programmes.map(({ code }) => code));
  // Two programmes with one name would be one line in a filter
  return [
    ...repeated(programmes.map(({ name }) => name)).map(
      (name) => `${name}: two programmes with this name`
    ),
    ...programmes.flatMap(({ code, specialisations }) =>
      repeated(specialisations.map(({ name }) => name)).map(
        (name) => `${code}: two specialisations are called ${name}`
      )
    ),
    ...repeated(courses.map(({ id }) => id)).map((id) => `${id}: twice`),
    ...courses.flatMap((course) => courseProblems(course, codes)),
    ...programmes
      .filter(
        ({ code }) =>
          !courses.some((course) =>
            course.inProgrammes.some((entry) => entry.code === code)
          )
      )
      .map(({ code }) => `${code}: no courses`),
  ];
}

/** The same for `course-details.json`, which must fit the courses it was built with. */
export function findDetailProblems(
  { courses }: Catalogue,
  details: Record<string, CourseDetails>
): string[] {
  const byId = new Map(courses.map((course) => [course.id, course]));
  const excludes = (one: string, other: string) =>
    byId.get(one)?.excludes.includes(other);
  return [
    ...Object.keys(details)
      .filter((id) => !byId.has(id))
      .map((id) => `${id}: details of an unknown course`),
    ...courses.flatMap(({ id }) => {
      const own = details[id];
      if (!own) {
        return [`${id}: no details`];
      }
      const others = [
        ...own.buildsOn,
        ...own.opens,
        ...own.continues.ids,
        ...own.alike.map((one) => one.id),
      ];
      const rules: [boolean, string][] = [
        [
          Boolean(own.outcomes.intro) || own.outcomes.points.length > 0,
          "no learning outcomes",
        ],
        [
          own.outcomes.points.every(Boolean) &&
            own.literature.every(({ title }) => title),
          "an empty outcome or title",
        ],
        [
          others.every((other) => other !== id && byId.has(other)),
          "points at itself or at an unknown course",
        ],
        [
          own.buildsOn.every((other) => details[other]?.opens.includes(id)) &&
            own.opens.every((other) => details[other]?.buildsOn.includes(id)),
          "buildsOn and opens disagree",
        ],
        [
          (own.continues.ids.length === 0 || Boolean(own.continues.text)) &&
            !own.continues.ids.some(
              (other) => excludes(id, other) || excludes(other, id)
            ),
          "continues: without words, or can't count together",
        ],
        [
          own.alike.length <= 6 &&
            own.alike.every(
              (one) =>
                one.words.length > 0 &&
                !(excludes(id, one.id) || excludes(one.id, id))
            ),
          "alike: too many, without words, or can't count together",
        ],
      ];
      return rules
        .filter(([fine]) => !fine)
        .map(([, problem]) => `${id}: ${problem}`);
    }),
  ];
}

if (process.argv[1]?.endsWith("check.ts")) {
  const catalogue: Catalogue = JSON.parse(
    readFileSync("data/courses.json", "utf8")
  );
  const problems = [
    ...findProblems(catalogue),
    ...findDetailProblems(
      catalogue,
      JSON.parse(readFileSync("data/course-details.json", "utf8"))
    ),
  ];
  console.log(
    problems.join("\n") ||
      `${catalogue.courses.length} courses in ${catalogue.programmes.length} programmes, read ${catalogue.builtAt}: no problems`
  );
  process.exitCode = problems.length > 0 ? 1 : 0;
}
