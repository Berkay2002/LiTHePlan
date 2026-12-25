import { cells, required, text } from "./html";

export interface PlanRow {
  /** Timetable modules; [] when the plan says "-". */
  blocks: number[];
  /** Struck through in the plan: the course is not given that term. */
  cancelled: boolean;
  code: string;
  credits: number;
  ecv: string;
  level: string;
  link: string | null;
  name: string;
  notes: string[];
  period: number;
  specialisation: string | null;
  /** The credits carry a "*": they are divided over several periods and/or terms. */
  split: boolean;
  term: number;
}

export interface ProgrammePlan {
  admission: string;
  campus: string;
  code: string;
  name: string;
  rows: PlanRow[];
  specialisations: { code: string; name: string }[];
  /** "Autumn 2027" by term number. */
  terms: Record<number, string>;
}

const SPLIT_NOTE =
  /^\*\s*(The course is divided into several semesters and\/or periods|Kursen läses över flera perioder)/;

export const parseAdmissions = (html: string) =>
  [
    ...html.matchAll(
      /<option value="(\/(?:en\/)?program\/[^"]+)"[^>]*>([\s\S]*?)<\/option>/g
    ),
  ].map(([, url, label]) => {
    const [admission, campus, ...name] = text(label).split(", ");
    return { admission, campus, name: name.join(", "), url };
  });

// Obligatorisk, Valbar, Frivillig: both languages give the English letters.
const ECV: Record<string, string> = { F: "V", O: "C", "O/V": "C/E", V: "E" };

const parseBlocks = (value: string, where: string): number[] => {
  if (value === "-") {
    return [];
  }
  const blocks = value.split("/").map(Number);
  if (!blocks.every((block) => [1, 2, 3, 4].includes(block))) {
    throw new Error(`Unknown timetable module "${value}" in ${where}`);
  }
  return blocks;
};

function parseRow(
  row: string,
  details: string,
  place: Pick<PlanRow, "period" | "specialisation" | "term">,
  swedish: boolean
): PlanRow {
  const [code, name, credits, level, blocks, ecv] = cells(row);
  const where = `${code} term ${place.term} period ${place.period}`;
  const amount = required(/^(\d+(?:[.,]\d+)?)(\*?)$/, credits, where);
  const notes = [
    ...details.matchAll(/<div class="details-entry">([\s\S]*?)<\/div>/g),
  ]
    .map((entry) => text(entry[1]))
    .filter(Boolean);
  const split = amount[2] === "*";
  if (split !== notes.some((note) => SPLIT_NOTE.test(note))) {
    throw new Error(`"*" and its explanation disagree in ${where}: ${notes}`);
  }
  return {
    ...place,
    blocks: parseBlocks(blocks, where),
    cancelled: /^<tr class="main-row inactive"/.test(row),
    code: required(/^[A-ZÅÄÖ0-9]{6}$/, code, where)[0],
    credits: Number(amount[1].replace(",", ".")),
    ecv: swedish ? (ECV[ecv] ?? ecv) : ecv,
    level: required(
      /^(G1N|G1F|G1E|G2F|G2E|G1X|G2X|GXX|A1N|A1F|A1E|A2E|AXX|A1X|A2X)$/,
      level,
      where
    )[0],
    link: row.match(/href="([^"]+)"/)?.[1] ?? null,
    name,
    notes: notes.filter((note) => !SPLIT_NOTE.test(note)),
    split,
  };
}

const CODE = /\b[A-ZÅÄÖ0-9]{4}\d{2}\b/g;
/**
 * The English notes on a row, but the Swedish ones where English has none, names other courses (TMAI02) or makes
 * a must weaker: "optional" (TBMI26), "should" (NBID86).
 */
export function notesOf(en: string[], sv: string[]) {
  const [english, swedish] = [en.join("\n"), sv.join("\n")];
  const codes = (words: string) => [...(words.match(CODE) ?? [])].sort().join();
  const wrong =
    codes(english) !== codes(swedish) ||
    (/optional together|\bshould\b/.test(english) &&
      /alternativobligatorisk|\bska\b/.test(swedish));
  return sv.length > 0 && (en.length === 0 || wrong) ? sv : en;
}

/** Everything a programme page says about its terms, rows in page order. */
export function parseProgramme(html: string): ProgrammePlan {
  const code = required(
    /<p class="subtitle">(6[CM][A-Z]{3})<\/p>/,
    html,
    "code"
  )[1];
  // A two-year master's programme's terms 1, 2, 3 are the same autumn, spring, autumn as terms 7, 8, 9.
  const master = code[1] === "M";
  const title = required(
    master
      ? /<h1>([\s\S]*?),\s*120\s*(?:credits|hp)/
      : /<h1>([\s\S]*?),\s*300\s*(?:credits|hp)/,
    html,
    `${code}: name and length`
  )[1];
  const selected = required(
    /<option value="[^"]+" selected="selected">([\s\S]*?)<\/option>/,
    html,
    "admission"
  );
  const swedish = html.includes('<html lang="sv"');
  // "HT 2024, Linköping, Computer Science and Engineering, Master of Science in Engineering"
  const [admission, campus, ...label] = text(selected[1]).split(", ");
  const specialisations = new Map<string, string[]>();
  const terms: Record<number, string> = {};
  const rows: PlanRow[] = [];

  const sections = html.split(/<h3>(?=(?:Semester|Termin) \d+ )/).slice(1);
  for (const section of sections) {
    const [, number, label] = required(
      /^(?:Semester|Termin) (\d+) ([^<]+)<\/h3>/,
      section,
      "semester heading"
    );
    const term = Number(number) + (master ? 6 : 0);
    terms[term] = label.trim();

    for (const table of section
      .split(/<div class="specialization" data-specialization="/)
      .slice(1)) {
      const code = table.slice(0, table.indexOf('"')) || null;
      const caption = text(
        table.match(/<caption>([\s\S]*?)<\/caption>/)?.[1] ?? ""
      );
      if (code) {
        const name = required(
          /^(?:Specialisation|Inriktning): (.+?)(?: — .*)?$/,
          caption,
          code
        )[1];
        specialisations.set(code, [name, ...(specialisations.get(code) ?? [])]);
      }
      for (const body of table.split(/<tbody class="period">/).slice(1)) {
        const period = Number(
          required(/Period (\d)<\/th>/, body, code ?? "")[1]
        );
        const parts = [
          ...body.matchAll(
            /(<tr class="main-row[\s\S]*?<\/tr>)\s*(<tr class="details-row[\s\S]*?<\/tr>)/g
          ),
        ];
        if (parts.length !== body.split('<tr class="main-row').length - 1) {
          throw new Error(`Rows lost in term ${term}, ${code}`);
        }
        for (const [, row, details] of parts) {
          rows.push(
            parseRow(
              row,
              details,
              { period, specialisation: code, term },
              swedish
            )
          );
        }
      }
    }
  }
  if (rows.length !== html.split('<tr class="main-row').length - 1) {
    throw new Error("Rows lost between the sections");
  }
  return {
    admission,
    campus,
    code,
    // "Master's Programme in Mechanical Engineering": without the prefix it would have the five-year programme's name.
    name: master
      ? text(title)
      : label.join(", ").replace(/, Master of Science in Engineering$/, ""),
    rows,
    // The English page gives TMSO in 6CTMA its own name in one term and TMBA's in the others
    specialisations: [...specialisations].map(([code, names]) => ({
      code,
      name:
        names.find((name) =>
          [...specialisations].every(
            ([other, theirs]) => other === code || !theirs.includes(name)
          )
        ) ?? names[0],
    })),
    terms,
  };
}
