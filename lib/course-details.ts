import "server-only";

import data from "@/data/course-details.json";
import { withApostrophes } from "@/lib/apostrophes";

/** What only a course's own page and the comparison need: `data/course-details.json`, built with the catalogue. */
export interface CourseDetails {
  /** At most 6 courses closest in content, the closest first, with the words they share. Never a pair that can't count together. */
  alike: { id: string; words: string[] }[];
  /** Courses in the catalogue that the text under "Prerequisites" names, by code or exact name. Never "required". */
  buildsOn: string[];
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
  /** "Teaching and working methods", one line per paragraph. */
  teaching: string | null;
}

const NOTHING: CourseDetails = {
  alike: [],
  buildsOn: [],
  literature: [],
  opens: [],
  outcomes: { intro: null, points: [] },
  teaching: null,
};

const details = withApostrophes(data) as Record<string, CourseDetails>;

export const courseDetails = (id: string): CourseDetails =>
  details[id] ?? NOTHING;
