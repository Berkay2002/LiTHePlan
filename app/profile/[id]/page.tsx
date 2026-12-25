import type { Metadata } from "next";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
import { getCourse } from "@/lib/catalogue";
import { decodePlan } from "@/lib/plan-link";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";

export const metadata: Metadata = {
  robots: { index: false },
  title: "A shared plan",
};

// shortcut: a plain page until page/shared is merged; plans saved in the database don't open here yet
export default async function SharedPlan({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const plan = decodePlan(decodeURIComponent((await params).id));
  return (
    <SitePage>
      <div className="wrap page-text">
        <h1>A shared plan</h1>
        {plan ? (
          MASTER_PROGRAM_TERMS.map((term) => (
            <section key={term}>
              <h2>Term {term}</h2>
              <ul>
                {plan[term].map((id) => (
                  <li key={id}>
                    {id} {getCourse(id)?.name}
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p>This plan can’t be shown right now.</p>
        )}
        <ButtonLink href="/">All courses</ButtonLink>
      </div>
    </SitePage>
  );
}
