import { PlanPage } from "@/components/a/plan-page";
import { SiteFooter } from "@/components/a/site-footer";
import { SiteHeader } from "@/components/a/site-header";
import { catalogue } from "@/lib/catalogue";

export default function EditPlan() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <PlanPage terms={catalogue.terms} />
      </main>
      <SiteFooter />
    </>
  );
}
