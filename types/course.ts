// types/course.ts

export type StudyTerm = 7 | 8 | 9;

/** When a course is given: the timetable blocks it takes in each period. An empty list means "not timetabled". */
export interface Offering {
  campus: string;
  /** A course that starts in `term` and goes on in the next one. Its credits count once, in `term`. */
  continues?: Pick<Offering, "periods" | "term">;
  periods: { 1?: number[]; 2?: number[] };
  /** Only when a course is given more than once in a term: the programmes whose plan holds this occasion. */
  programmes?: string[];
  term: StudyTerm;
}

export interface ExamModule {
  code: string;
  credits: number;
  grading: string;
  name: string;
}

/**
 * Course interface representing a Swedish university course
 * Used for both mock data and final schema
 */
export interface Course {
  /** Block within the period (1-4) - single block for 100% courses, two blocks for 50% courses */
  block: string[];

  /** Campus location or distance learning */
  campus: "Linköping" | "Norrköping" | "Distans";

  /** Courses the university says can be read at the same time although their blocks overlap. */
  coordinatedWith?: string[];

  /** Number of credits (typically 30 for master's courses) */
  credits: number;

  /** Array of examination types: TEN (written exam), LAB (lab work), PROJ (project), SEM (seminar), UPG (assignment), MUN (oral exam) */
  examination: ("TEN" | "LAB" | "PROJ" | "SEM" | "UPG" | "MUN")[];

  /** Course examiner/instructor */
  examinator?: string | null;

  /** Course codes that can't be in the same degree, checked when the data is built. Missing in plans saved before 2027. */
  excludes?: string[];

  /** Huvudområde (main subject area) - comma-separated string from database */
  huvudomrade?: string | null;

  /** Huvudområden as a list. Missing in old saved plans. */
  huvudomraden?: string[];
  /** Unique course identifier (e.g., 'TQXX33') */
  id: string;

  /** Which programmes have the course, when, and whether it is compulsory there. Missing in old saved plans. */
  inProgrammes?: {
    code: string;
    /** C = compulsory, E = elective, V = voluntary (doesn't count in the degree), C/E = one of a group. */
    ecv: string;
    specialisation: string | null;
    term: StudyTerm;
  }[];

  /** Course level in Swedish */
  level: "grundnivå" | "avancerad nivå";

  /** Course name in English */
  name: string;

  /** Optional notes about course restrictions or warnings */
  notes?: string | null;

  /** When the course is given; the truth that term, period, block and pace are derived from. Missing in old saved plans. */
  offerings?: Offering[];

  /** Orientations (specializations within programs) this course belongs to */
  orientations?: string[];

  /** Study pace (100% = full-time, 50% = part-time) */
  pace: "100%" | "50%";

  /** Period within the term (1 or 2) */
  period: string[];

  /** Programs (main degree programs) this course belongs to */
  programs: string[];

  /** Study director/academic coordinator */
  studierektor?: string | null;

  /** Academic term(s) (7 = first year, 8 = second year, 9 = third year) */
  term: string[];
}

/**
 * Type guard to validate if an object conforms to the Course interface
 */
export function isValidCourse(course: unknown): course is Course {
  if (!course || typeof course !== "object") {
    return false;
  }

  const courseObj = course as Record<string, unknown>;

  return (
    typeof courseObj.id === "string" &&
    typeof courseObj.name === "string" &&
    typeof courseObj.credits === "number" &&
    (courseObj.level === "grundnivå" || courseObj.level === "avancerad nivå") &&
    Array.isArray(courseObj.term) &&
    courseObj.term.every(
      (t) => typeof t === "string" && ["7", "8", "9"].includes(t)
    ) &&
    Array.isArray(courseObj.period) &&
    courseObj.period.every(
      (p) => typeof p === "string" && ["1", "2"].includes(p)
    ) &&
    Array.isArray(courseObj.block) &&
    courseObj.block.every(
      (b) => typeof b === "string" && ["1", "2", "3", "4"].includes(b)
    ) &&
    (courseObj.pace === "100%" || courseObj.pace === "50%") &&
    Array.isArray(courseObj.examination) &&
    courseObj.examination.every(
      (e) =>
        typeof e === "string" &&
        ["TEN", "LAB", "PROJ", "SEM", "UPG", "MUN"].includes(e)
    ) &&
    ["Linköping", "Norrköping", "Distans"].includes(
      courseObj.campus as string
    ) &&
    Array.isArray(courseObj.programs) &&
    (courseObj.orientations === undefined ||
      Array.isArray(courseObj.orientations)) &&
    (courseObj.notes === undefined ||
      courseObj.notes === null ||
      typeof courseObj.notes === "string")
  );
}

/** A course as `data/courses.json` holds it: everything in `Course`, plus what only the course page needs. */
export interface CatalogueCourse extends Course {
  content?: string;
  /** Courses the university says can be read at the same time although their timetable modules overlap. */
  coordinatedWith?: string[];
  /** What a student must have to take the course: binding, unlike `prerequisites`. */
  entryRequirements?: string;
  excludes: string[];
  huvudomraden: string[];
  inProgrammes: {
    code: string;
    ecv: string;
    specialisation: string | null;
    term: StudyTerm;
  }[];
  /** Of teaching: "Swedish", "English", or "Swedish/English" (English when someone doesn't know Swedish). */
  language?: string;
  levelCode: string;
  modules: ExamModule[];
  nameSv: string;
  offerings: Offering[];
  /** What a programme plan says about the course, in the university's words. */
  planNotes?: {
    programmes: string[];
    /** Missing when the note stands on every row the course has in those programmes. */
    standsOn?: {
      programme: string;
      specialisation: string | null;
      term: StudyTerm;
    }[];
    text: string;
  }[];
  prerequisites?: string;
  /** The course page's "Specific information" as it stands: exclusions, but also "not generally selectable from term 7". */
  specificInformation?: string;
  url: string;
}

export interface Programme {
  /** Whose plan was read: "HT 2024", or "HT 2027" for a master's programme. */
  admission?: string;
  code: string;
  /** Missing means "civilingenjör". A master's programme's terms 1, 2, 3 are stored as 7, 8, 9: the same calendar terms. */
  kind?: "civilingenjör" | "master";
  name: string;
  nameSv: string;
  specialisations: { code: string; name: string; nameSv?: string }[];
  url: string;
}

export interface Catalogue {
  /** Which admission the plans are for, e.g. "HT 2024". */
  admission: string;
  /** The day the university's pages were read, YYYY-MM-DD. */
  builtAt: string;
  courses: CatalogueCourse[];
  /** Programmes a student may look for here in vain, and why. */
  leftOut?: {
    code: string;
    /** A programme with nearly the same plan. */
    insteadOf?: string;
    name: string;
    nameSv: string;
    reason: string;
  }[];
  programmes: Programme[];
  source: string;
  terms: Record<StudyTerm, string>;
}

/** `data/removed-courses.json`: courses that were on the site before and are not in the catalogue. */
export interface RemovedCourse {
  code: string;
  kind: "closed" | "not-given" | "not-in-plans";
  name: string;
  nameSv: string;
  /** Whole sentences, ready to show. */
  reason: string;
  /** Only when the university names one; it is in the catalogue. */
  replacedBy?: string;
  url: string;
}

/** What a page says about where the course data comes from. */
export type CatalogueAbout = Pick<
  Catalogue,
  "admission" | "builtAt" | "source" | "terms"
>;

/** What the list, the filters and the plan need. Sent to the browser once, as /courses.json. */
export type ListedCourse = Omit<
  CatalogueCourse,
  "content" | "modules" | "prerequisites"
>;
