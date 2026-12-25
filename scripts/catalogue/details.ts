import type { CourseDetails } from "@/lib/course-details";
import { paragraphs, text } from "./html";

type Outcomes = CourseDetails["outcomes"];
type Book = CourseDetails["literature"][number];

/** A list typed by hand: "- ", "* ", "1. ", "II. ", "Goal 3: ", "(M1) ". */
const TYPED_MARK =
  /^(?:[-–*·•]\s*|\d+[.)]\s+|[IVX]+\.\s+(?:\.\.\.)?|Goal \d+:\s*|(?=\(M\d\)))/;
/** The line before a list whose lines have no mark at all. */
const LEAD_IN = /(?::|\b(?:able to|kunna))$/;
const LOWER_CASE = /^[a-zåäö]/;

/**
 * "Intended learning outcomes". Some pages have several lists: the line above a later one
 * becomes a point that ends with a colon, so that nothing is said about the wrong thing.
 */
export function readOutcomes(html: string): Outcomes {
  const lines = paragraphs(
    html
      .replace(
        /<(\/?)(li|ul|p)\b[^>]*>/gi,
        (_, end: string, name: string) => `<${end}${name.toLowerCase()}>`
      )
      .replace(/<li>\s*(?:<(?:p|div|span)[^>]*>\s*)+/g, "<li>")
  )
    .split("\n")
    .filter(Boolean)
    .map((line) => ({
      line: line.replace(TYPED_MARK, ""),
      marked: TYPED_MARK.test(line),
    }));

  let start = lines.findIndex(({ marked }) => marked);
  if (start < 0) {
    start =
      lines.findIndex(({ line }) => LEAD_IN.test(line)) + 1 ||
      Number.POSITIVE_INFINITY;
    for (const one of lines.slice(start)) {
      one.marked = true;
    }
  }
  const intro = lines.slice(0, start).map(({ line }) => line);

  const points: string[] = [];
  let startsNext = false;
  for (const [index, { line, marked }] of lines.slice(start).entries()) {
    const last = points.at(-1) ?? "";
    const next = lines[start + index + 1];
    const small = LOWER_CASE.test(line);
    // TBMT44: "formulate," stands above "• solve, and evaluate signal processing problems"
    const startsNextNow =
      small &&
      !marked &&
      line.endsWith(",") &&
      Boolean(next?.marked && LOWER_CASE.test(next.line));
    if (startsNext) {
      points[points.length - 1] = `${last} ${line}`;
    } else if (
      small &&
      !marked &&
      (last.endsWith(":") || (next && !(startsNextNow || /[.;,]$/.test(last))))
    ) {
      points[points.length - 1] = `${last} ${line}`;
    } else if (marked || small || !next) {
      points.push(line);
    } else if (!intro.includes(line)) {
      points.push(line.replace(/\s*:?$/, ":"));
    }
    startsNext = startsNextNow;
  }
  return { intro: intro.join("\n") || null, points };
}

/** "Supplementary courses" in "Other information": the lines under it, up to the next heading. */
export const readContinues = (information: string): string =>
  information
    .match(
      /^(?:Supplementary courses?|Påbyggnadskurs(?:er)?)\s*:?\s*([\s\S]*?)(?=\n(?:About teaching and examination language|Om undervisnings- och examinationsspråk)|(?![\s\S]))/im
    )?.[1]
    .trim() ?? "";

const GROUPS: Record<string, string> = {
  Articles: "article",
  Artiklar: "article",
  Books: "",
  Böcker: "",
  Compendia: "",
  Kompendier: "",
  Other: "",
  Websites: "",
  Webbsidor: "",
  Övrigt: "",
  "Additional literature": "Additional literature",
  "Compulsory literature": "Compulsory literature",
  "Kompletterande litteratur": "Additional literature",
  "Obligatorisk litteratur": "Compulsory literature",
};
/** The page says that nothing is decided, which is the same as saying nothing. */
const NOT_YET = /^(?:Fastställs senare|To be decided)[^\n]{0,20}$/i;

/** Library records list every ISBN of every binding; one is enough to find the book. */
const oneIsbn = (line: string) => line.replace(/^(ISBN: [^,]+),.*$/, "$1");

function readBook(html: string, kind: string, isArticle: boolean): Book | null {
  const [, before, title, after] = html.match(
    /^([\s\S]*?)<i>([\s\S]*?)<\/i>([\s\S]*)$/
  ) ?? [null, "", "", html];
  const rest = paragraphs(after).split("\n").filter(Boolean).map(oneIsbn);
  const by = text(before)
    .replace(/, (?:Verfasser|Sonstige)(?=,|$)/g, "")
    .replace(/,$/, "");
  const [, author, year] = by.match(/^(.*?),?\s*\((\d{4}[\d\s,–-]*)\)$/) ?? [
    null,
    by,
    null,
  ];
  const named = text(title);
  // An article without a year: "authors, its title", and then the journal where a book has its title
  const parts =
    isArticle && author && !year
      ? { author: null, note: [named, ...rest], title: author }
      : {
          author: author || null,
          note: named ? rest : rest.slice(1),
          title: named || rest[0] || "",
        };
  parts.title = parts.title.replace(/[,:]$/, "");
  if (!parts.title || NOT_YET.test(parts.title)) {
    return null;
  }
  const note = [kind, ...parts.note].filter(Boolean).join("\n");
  return { ...parts, note: note || null, year };
}

/** "Course literature": lists under headings, or on older pages only text. */
export function readLiterature(html: string): Book[] {
  if (!html.includes("syllabus-literature-items")) {
    return paragraphs(html)
      .split("\n")
      .flatMap((line) => readBook(line, "", false) ?? []);
  }
  let kind = "";
  let isArticle = false;
  const books: Book[] = [];
  for (const [, heading, item] of html.matchAll(
    /<h[34][^>]*>([\s\S]*?)<\/h[34]>|<li>([\s\S]*?)(?=<\/?li>)/g
  )) {
    if (heading === undefined) {
      books.push(...[readBook(item, kind, isArticle) ?? []].flat());
      continue;
    }
    const group = GROUPS[text(heading)];
    if (group === undefined) {
      throw new Error(`Unknown kind of literature: ${text(heading)}`);
    }
    if (group.includes(" ")) {
      kind = group;
    }
    isArticle = group === "article";
  }
  return books;
}
