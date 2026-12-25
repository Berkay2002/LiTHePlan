import { inEnglish } from "@/components/about/admission";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { nameSpecialisations } from "@/lib/course-page";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";

/** For `ProgrammeChoice`, drawn on the server: every programme by name, with how many courses it has. */
export const programmes = catalogue.programmes
  .map(({ code, kind, name, nameSv, specialisations }) => ({
    code,
    count: findCourses(listedCourses, { ...EMPTY_QUERY, programme: code })
      .length,
    kind,
    name,
    nameSv,
    specialisations: nameSpecialisations({ specialisations }),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** The programmes a student may look for that aren't here, and why. */
export const leftOut = (catalogue.leftOut ?? []).map((programme) => ({
  ...programme,
  reason: inEnglish(programme.reason),
}));
