import type { CourseQuery } from "@/lib/course-query";
import { EXAMS } from "@/lib/course-words";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { ProgrammeOption } from "./programme-choice";

export interface ActiveFilter {
  label: string;
  /** What to change to be without it. */
  without: Partial<CourseQuery>;
}

/** What narrows the list, one by one, in the words a student would use. The text and the programme have their own places. */
export function listFilters(
  query: CourseQuery,
  programme: ProgrammeOption | undefined,
  nameTerm: (term: MasterProgramTerm) => number
): ActiveFilter[] {
  const filters: (ActiveFilter | false | null | 0 | "" | undefined)[] = [
    query.term && {
      label: `Term ${nameTerm(query.term)}`,
      without: { term: null },
    },
    (query.period || query.block) && {
      label: [
        query.period && `period ${query.period}`,
        query.block && `block ${query.block}`,
      ]
        .filter(Boolean)
        .join(", ")
        .replace(/^./, (letter) => letter.toUpperCase()),
      without: { block: null, period: null },
    },
    query.specialisation && {
      label:
        programme?.specialisations.find(
          ({ code }) => code === query.specialisation
        )?.name ?? query.specialisation,
      without: { specialisation: null },
    },
    query.level && {
      label: query.level === "grundnivå" ? "Grundnivå" : "Avancerad nivå",
      without: { level: null },
    },
    query.huvudomrade && {
      label: query.huvudomrade,
      without: { huvudomrade: null },
    },
    query.campus && { label: query.campus, without: { campus: null } },
    query.language && {
      label: `In ${query.language}`,
      without: { language: null },
    },
    ...query.examsWith.map((exam) => ({
      label: EXAMS[exam] ?? exam,
      without: { examsWith: query.examsWith.filter((other) => other !== exam) },
    })),
    ...query.examsWithout.map((exam) => ({
      label: `No ${(EXAMS[exam] ?? exam).toLowerCase()}`,
      without: {
        examsWithout: query.examsWithout.filter((other) => other !== exam),
      },
    })),
  ];
  return filters.filter((filter) => Boolean(filter)) as ActiveFilter[];
}
