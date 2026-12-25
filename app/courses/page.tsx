import type { Metadata } from "next";
import { Catalogue } from "@/components/courses/catalogue";
import { EarlyChoice } from "@/components/courses/early-choice";
import { leftOut, programmes } from "@/components/courses/programme-list";
import { EarlyPlan } from "@/components/plan/early-plan";
import { SitePage } from "@/components/site/site-page";
import rules from "@/data/programme-rules.json";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { readGoals } from "@/lib/plan-goals";
import type { ProgrammeRules } from "@/types/programme-rules";

const goals = readGoals(rules as unknown as ProgrammeRules);
const FIRST_ROWS = 12;

const WITHOUT_SCRIPTS =
  ".strip,.strip-track,.undecided>.list-title .text-link,.left-out-list .text-link,.undecided>.text-link,.row-add{display:none!important}.strip-head{margin:0!important}";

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

export const metadata: Metadata = {
  alternates: { canonical: "/courses" },
  description: `Search ${listedCourses.length} courses for terms 7, 8 and 9 at Linköping University by programme, period, block and level, and see which ones fit your plan. Unofficial.`,
  title: "Find courses for terms 7, 8 and 9",
};

export default function Planner() {
  return (
    <SitePage>
      <EarlyChoice />
      <EarlyPlan />
      <noscript>
        {/* What only works with scripts isn't shown without them. */}
        <style>{WITHOUT_SCRIPTS}</style>
      </noscript>
      <Catalogue
        firstCourses={findCourses(listedCourses, EMPTY_QUERY).slice(
          0,
          FIRST_ROWS
        )}
        goals={goals}
        leftOut={leftOut}
        options={options}
        programmes={programmes}
        terms={catalogue.terms}
        total={listedCourses.length}
      />
    </SitePage>
  );
}
