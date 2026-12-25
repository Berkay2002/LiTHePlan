import type { Metadata } from "next";
import { PlanPage } from "@/components/plan/plan-page";
import { SitePage } from "@/components/site/site-page";
import { catalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "My plan" };

export default function EditPlan() {
  return (
    <SitePage>
      <PlanPage terms={catalogue.terms} />
    </SitePage>
  );
}
