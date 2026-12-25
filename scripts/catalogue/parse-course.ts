import type { CourseDetails } from "@/lib/course-details";
import type { ExamModule, Hours } from "@/types/course";
import { readContinues, readLiterature, readOutcomes } from "./details";
import { cells, paragraphs, required, text } from "./html";

/** One line of the course page's own "Course offered for" table. */
export interface OfferedRow {
  /** As printed: "2/4", "-". */
  block: string;
  campus: string;
  ecv: string;
  /** Of teaching. "Swedish/English": in English when someone in the group doesn't know Swedish. */
  language: string;
  period: string;
  /** "/program/6cddd/5723": which plan the line belongs to. */
  plan: string | null;
  programme: string;
  term: string;
  /** The specialisation's name, or null for the programme as a whole. */
  title: string;
}

export interface CoursePage {
  code: string;
  content: string;
  /** The courses to go on with, in the page's own words. */
  continues: string;
  credits: number;
  director: string;
  /** "The course is disused…" with its replacement, or that every occasion is cancelled, when the page says so. */
  disused: string;
  /** Which edition of the syllabus the page shows, "HT 2027". */
  edition: string;
  /** The page's address for every edition, newest first: "/en/kurs/TGTU94/vt-2027". */
  editions: string[];
  /** What a student must have to take the course. `prerequisites` is only the knowledge it builds on. */
  entryRequirements: string;
  examiner: string;
  /** Null where the page has the label and no number. */
  hours: Hours;
  level: string;
  literature: CourseDetails["literature"];
  mainFields: string[];
  modules: ExamModule[];
  name: string;
  offered: OfferedRow[];
  outcomes: CourseDetails["outcomes"];
  prerequisites: string;
  /** Every syllabus section's text by its Swedish or English heading. */
  sections: Record<string, string>;
  teaching: string;
}

const number = (value: string) => Number(value.replace(",", "."));

/** "Preliminary scheduled hours: 48 h Recommended self-study hours: 112 h", in either language. */
const HOURS =
  /^(?:Preliminary scheduled hours|Preliminär schemalagd tid): ?(\d*) h (?:Recommended self-study hours|Rekommenderad självstudietid): ?(\d*) h$/;

function readHours(line: string, code: string): Hours {
  const [scheduled, self] = required(HOURS, line, `${code} hours`)
    .slice(1)
    .map((hours) => (hours ? Number(hours) : null));
  return { scheduled, self };
}

function parseSections(html: string, heading: RegExp) {
  const parts = html.split(heading);
  const sections: Record<string, string> = {};
  for (let index = 1; index < parts.length; index += 2) {
    sections[text(parts[index])] = parts[index + 1];
  }
  return sections;
}

export function parseCourse(html: string): CoursePage {
  const [, title, amount] = required(
    /<h1>([\s\S]*?),\s*([\d.,]+)\s*(?:credits|hp)\s*<\/h1>/,
    html,
    "h1"
  );
  const code = required(
    /<p class="subtitle">([A-ZÅÄÖ0-9]{6})<\/p>/,
    html,
    "code"
  )[1];
  const overview = html.slice(
    html.indexOf('id="overview"'),
    html.indexOf('id="syllabus"')
  );
  const syllabus = html.slice(
    html.indexOf('id="syllabus"'),
    html.indexOf("<aside", html.indexOf('id="syllabus"'))
  );
  const examination = html.slice(
    html.indexOf('id="examination"'),
    html.indexOf('id="commonRules"')
  );
  const facts = parseSections(
    overview.slice(0, overview.indexOf('<div class="overview-deviation-link')),
    /<h2 class="overview-label">([\s\S]*?)<\/h2>/
  );
  const raw = parseSections(syllabus, /<h2>([\s\S]*?)<\/h2>/);
  const sections = Object.fromEntries(
    Object.entries(raw).map(([name, body]) => [name, paragraphs(body)])
  );
  const section = (...names: string[]) =>
    names.map((name) => sections[name]).find(Boolean) ?? "";
  const markup = (...names: string[]) =>
    names.map((name) => raw[name]).find(Boolean) ?? "";
  const fact = (...names: string[]) =>
    text(names.map((name) => facts[name]).find(Boolean) ?? "");

  const examRows = [
    ...examination.matchAll(/<tr>\s*(<td>[\s\S]*?)<\/tr>/g),
  ].map((row) => cells(row[1]));
  const modules = examRows.map(([module, name, scope, grading]) => ({
    code: module,
    credits: number(
      required(/^([\d.,]+) (?:credits|hp)$/, scope, `${code} ${module}`)[1]
    ),
    grading,
    name,
  }));

  const offered = [
    ...overview.matchAll(
      /<tr>\s*(<td class="match-content-width">[\s\S]*?)<\/tr>/g
    ),
  ].map((row) => {
    const [programme, name, term, period, block, language, campus, ecv] = cells(
      row[1]
    );
    return {
      block,
      campus,
      ecv,
      language,
      period,
      plan: row[1].match(/href="(?:\/en)?(\/program\/[^"]+)"/)?.[1] ?? null,
      programme,
      term,
      title: name,
    };
  });

  return {
    code,
    content: section("Course content", "Kursinnehåll"),
    continues: readContinues(section("Other information", "Övrig information")),
    credits: number(amount),
    director: fact(
      "Director of studies or equivalent",
      "Studierektor eller motsvarande"
    ),
    // Up to three boxes: closed, closed with every occasion cancelled, and only cancelled
    disused: [
      ...overview.matchAll(
        /<div class="overview-(?:disused|inactive)-message(?:-inactive)?">([\s\S]*?)<\/div>/g
      ),
    ]
      .map((message) => text(message[1]))
      .join(" "),
    edition: text(
      html.match(
        /<option value="[^"]+" selected="selected">([\s\S]*?)<\/option>/
      )?.[1] ?? ""
    ),
    editions: [
      ...html.matchAll(/<option value="((?:\/en)?\/kurs\/[^"]+)"/g),
    ].map(([, url]) => url),
    entryRequirements: section("Entry requirements", "Förkunskapskrav").replace(
      /^-$/,
      ""
    ),
    examiner: fact("Examiner", "Examinator"),
    hours: readHours(fact("Education components", "Undervisningstid"), code),
    level: section("Advancement level", "Fördjupningsnivå"),
    literature: readLiterature(markup("Course literature", "Kurslitteratur")),
    mainFields: section("Main field of study", "Huvudområde")
      .split(", ")
      .filter(Boolean),
    modules,
    name: text(title),
    offered,
    outcomes: readOutcomes(markup("Intended learning outcomes", "Lärandemål")),
    prerequisites: section("Prerequisites", "Rekommenderade förkunskaper"),
    sections,
    teaching: section(
      "Teaching and working methods",
      "Undervisnings- och arbetsformer"
    ),
  };
}
