import { ProgrammeRules } from "@/components/rules/programme-rules";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { nameSpecialisations } from "@/lib/course-page";
import { listPlanned } from "@/lib/programme-page";
import { getProgrammeRules } from "@/lib/programme-rules";
import { shortenProgramme } from "@/lib/programme-search";
import { termNumber } from "@/lib/term-names";
import type { Programme } from "@/types/course";
import { ProgrammePlan } from "./programme-plan";
import "./programme-page.css";

const NOTHING_PLANNED: ReadonlySet<string> = new Set();

export function ProgrammePage({ programme }: { programme: Programme }) {
  const { code, kind, name, nameSv } = programme;
  const courses = listPlanned(listedCourses, code);
  const rules = getProgrammeRules(code);
  const terms = [...new Set(courses.map(({ term }) => term))].sort();

  return (
    <article className="wrap degree">
      <ProgrammePlan
        code={code}
        courses={courses}
        name={shortenProgramme(name)}
        specialisations={nameSpecialisations(programme)}
        terms={terms.map((term) => ({
          number: termNumber(term, kind),
          season: catalogue.terms[term].toLowerCase(),
          term,
        }))}
      >
        <h1 data-long={name.length > 42 ? "" : undefined}>
          {name.replaceAll("'", "’")}{" "}
          <span className="light" lang="sv">
            {nameSv}
          </span>
        </h1>
      </ProgrammePlan>
      {rules ? <ProgrammeRules planned={NOTHING_PLANNED} view={rules} /> : null}
    </article>
  );
}
