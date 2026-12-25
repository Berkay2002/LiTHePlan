import { preload } from "react-dom";
import { inEnglish } from "@/components/about/admission";
import { Catalogue } from "@/components/courses/catalogue";
import { EarlyChoice } from "@/components/courses/early-choice";
import { SitePage } from "@/components/site/site-page";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";

const FIRST_ROWS = 12;

const WITHOUT_SCRIPTS =
  ".strip,.strip-track,.undecided>:not(.elsewhere),.elsewhere>.text-link,.row-add{display:none!important}.strip-head{margin:0!important}";

const unique = (values: string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, "sv"));

const options = {
  areas: unique(listedCourses.flatMap((course) => course.huvudomraden)),
  campuses: unique(
    listedCourses.flatMap((course) =>
      course.offerings.map(({ campus }) => campus)
    )
  ),
  exams: unique(listedCourses.flatMap((course) => course.examination)),
};

const programmes = catalogue.programmes
  .map(({ code, kind, name, nameSv, specialisations }) => ({
    code,
    count: findCourses(listedCourses, { ...EMPTY_QUERY, programme: code })
      .length,
    kind,
    name,
    nameSv,
    specialisations,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const leftOut = (catalogue.leftOut ?? []).map((programme) => ({
  ...programme,
  reason: inEnglish(programme.reason),
}));

export default function Home() {
  // The whole list, on its way while the scripts still load: a link to a search needs it for its first row.
  preload("/courses.json", {
    as: "fetch",
    crossOrigin: "anonymous",
    fetchPriority: "low",
  });
  return (
    <SitePage>
      <EarlyChoice />
      <noscript>
        {/* What only works with scripts isn't shown without them. */}
        <style>{WITHOUT_SCRIPTS}</style>
      </noscript>
      <Catalogue
        firstCourses={findCourses(listedCourses, EMPTY_QUERY).slice(
          0,
          FIRST_ROWS
        )}
        leftOut={leftOut}
        options={options}
        programmes={programmes}
        terms={catalogue.terms}
        total={listedCourses.length}
      />
    </SitePage>
  );
}
