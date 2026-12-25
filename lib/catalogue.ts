import "server-only";

import data from "@/data/courses.json";
import { withApostrophes } from "@/lib/apostrophes";
import type { Catalogue, CatalogueCourse, ListedCourse } from "@/types/course";

/** The whole course catalogue: a dated file in the repo, built by `bun run data:build`. No database. */
export const catalogue = withApostrophes(data) as unknown as Catalogue;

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
