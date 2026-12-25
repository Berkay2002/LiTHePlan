import { readFileSync } from "node:fs";
import type { Catalogue, CatalogueCourse } from "@/types/course";

const CODE = /^[A-ZÅÄÖ]{3,4}\d{2,3}$/;
const LEVELS = {
  "avancerad nivå": /^A(1N|1F|1E|1X|2E|2X|XX)$/,
  grundnivå: /^G(1N|1F|1E|1X|2F|2E|2X|XX)$/,
};
/** The university's own pages have no course content for these, in either language. */
const WITHOUT_CONTENT = ["TSBK38"];
const CAMPUSES = ["Linköping", "Norrköping", "Distans"];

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

if (process.argv[1]?.endsWith("check.ts")) {
  const catalogue: Catalogue = JSON.parse(
    readFileSync("data/courses.json", "utf8")
  );
  const problems = findProblems(catalogue);
  console.log(
    problems.join("\n") ||
      `${catalogue.courses.length} courses in ${catalogue.programmes.length} programmes, read ${catalogue.builtAt}: no problems`
  );
  process.exitCode = problems.length > 0 ? 1 : 0;
}
