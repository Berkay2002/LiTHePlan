import type { Metadata } from "next";
import { programmes } from "@/components/courses/programme-list";
import { EarlyPlan } from "@/components/plan/early-plan";
import { PlanPage } from "@/components/plan/plan-page";
import { SitePage } from "@/components/site/site-page";
import rules from "@/data/programme-rules.json";
import removedCourses from "@/data/removed-courses.json";
import { catalogue } from "@/lib/catalogue";
import { readGoals } from "@/lib/plan-goals";
import type { ProgrammeRules } from "@/types/programme-rules";

export const metadata: Metadata = {
  title: "My plan",
  robots: { follow: false, index: false },
};

const goals = readGoals(rules as unknown as ProgrammeRules);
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
