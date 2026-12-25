import "server-only";

import data from "@/data/courses.json";
import { withApostrophes } from "@/lib/apostrophes";
import type { Catalogue, CatalogueCourse, ListedCourse } from "@/types/course";

const source = withApostrophes(data) as unknown as Catalogue;

/** Names the university has misspelt, which here would read as ours. See data/README.md. */
const MISSPELT: Record<string, string> = {
  "Autonomus systems": "Autonomous systems",
};

/** The whole course catalogue: a dated file in the repo, built by `bun run data:build`. No database. */
export const catalogue: Catalogue = {
  ...source,
  programmes: source.programmes.map((programme) => ({
    ...programme,
    specialisations: programme.specialisations.map((one) => ({
      ...one,
      name: MISSPELT[one.name] ?? one.name,
    })),
  })),
};

const byId = new Map(catalogue.courses.map((course) => [course.id, course]));

export const getCourse = (id: string): CatalogueCourse | undefined =>
  byId.get(id);

export const getProgramme = (code: string) =>
  catalogue.programmes.find((programme) => programme.code === code);

const toListed = ({
  content: _content,
  modules: _modules,
  prerequisites: _prerequisites,
  swedish: _swedish,
  ...listed
}: CatalogueCourse): ListedCourse => listed;

export const listedCourses: ListedCourse[] = catalogue.courses.map(toListed);

export const listedById = new Map(
  listedCourses.map((course) => [course.id, course])
);
