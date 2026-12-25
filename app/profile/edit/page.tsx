import type { Metadata } from "next";
import { EarlyPlan } from "@/components/plan/early-plan";
import { PlanPage } from "@/components/plan/plan-page";
import { SitePage } from "@/components/site/site-page";
import rules from "@/data/programme-rules.json";
import removedCourses from "@/data/removed-courses.json";
import { catalogue, listedCourses } from "@/lib/catalogue";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { readGoals } from "@/lib/plan-goals";
import type { ProgrammeRules } from "@/types/programme-rules";

export const metadata: Metadata = {
  title: "My plan",
  robots: { follow: false, index: false },
};

const goals = readGoals(rules as unknown as ProgrammeRules);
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
const removed = Object.fromEntries(
  removedCourses.map(({ code, reason, replacedBy }) => [
    code,
    { reason, replacedBy },
  ])
);

export default function EditPlan() {
  return (
    <SitePage>
      <EarlyPlan />
      <PlanPage
        goals={goals}
        programmes={programmes}
        readOn={catalogue.builtAt}
        removed={removed}
        terms={catalogue.terms}
      />
    </SitePage>
  );
}
