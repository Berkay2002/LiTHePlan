import "server-only";

import data from "@/data/course-details.json";
import { withApostrophes } from "@/lib/apostrophes";

/** What only a course's own page and the comparison need: `data/course-details.json`, built with the catalogue. */
export interface CourseDetails {
  /** At most 6 courses closest in content, the closest first, with the words they share. Never a pair that can't count together. */
  alike: { id: string; words: string[] }[];
  /** Courses in the catalogue that the text under "Prerequisites" names, by code or exact name. Never "required". */
  buildsOn: string[];
  /**
   * "Supplementary courses": what the university itself names to go on with. `text` is its own words, empty when it
   * says nothing; `ids` are the ones in the catalogue, by code or exact name.
   */
  continues: { ids: string[]; text: string };
  /** As the page lists them. "Not stated" when empty. */
  literature: {
    author: string | null;
    note: string | null;
    title: string;
    year: string | null;
  }[];
  /** The other direction of `buildsOn`. */
  opens: string[];
  /** "Intended learning outcomes": the text before the list, and the list. */
  outcomes: { intro: string | null; points: string[] };
  /** The fields in Swedish, because the English page leaves them out. */
  swedish?: ("outcomes" | "teaching" | "literature" | "continues")[];
  /** "Teaching and working methods", one line per paragraph. */
  teaching: string | null;
}

const NOTHING: CourseDetails = {
  alike: [],
  buildsOn: [],
  continues: { ids: [], text: "" },
  literature: [],
  opens: [],
  outcomes: { intro: null, points: [] },
  teaching: null,
};

const details = withApostrophes(data) as Record<string, CourseDetails>;

export const courseDetails = (id: string): CourseDetails =>
  details[id] ?? NOTHING;
