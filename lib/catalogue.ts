import "server-only";

import data from "@/data/courses.json";
import type { Catalogue, CatalogueCourse, ListedCourse } from "@/types/course";

/** The whole course catalogue: a dated file in the repo, built by `bun run data:build`. No database. */
export const catalogue = data as unknown as Catalogue;

const byId = new Map(catalogue.courses.map((course) => [course.id, course]));

export const getCourse = (id: string): CatalogueCourse | undefined =>
  byId.get(id);

const swedishNames = new Map(
  catalogue.programmes.map(({ code, nameSv }) => [code, nameSv])
);

/**
 * This look shows the programmes' Swedish names, and saved plans, saved filters and shared addresses hold them, so new
 * courses must carry the same ones. It has never listed specialisations.
 */
const toListed = ({
  content: _content,
  modules: _modules,
  prerequisites: _prerequisites,
  ...listed
}: CatalogueCourse): ListedCourse => ({
  ...listed,
  orientations: [],
  programs: [...new Set(listed.inProgrammes.map(({ code }) => code))].map(
    (code) => swedishNames.get(code) ?? code
  ),
});

export const listedCourses: ListedCourse[] = catalogue.courses.map(toListed);
