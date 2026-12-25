import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoPlan, Ways } from "@/components/shared-plan/no-plan";
import { SharedPlanView } from "@/components/shared-plan/shared-plan";
import {
  asProfile,
  countCourses,
  describeSum,
} from "@/components/shared-plan/words";
import { SitePage } from "@/components/site/site-page";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { isSavedPlanId } from "@/lib/saved-plan";
import { planFromLink, type SharedPlan } from "@/lib/shared-plan";
import { SITE_URL } from "@/lib/site";
import { termNumber } from "@/lib/term-names";
import { openPlan, readAddress } from "./open-plan";

interface Props {
  params: Promise<{ id: string }>;
}

const addressOf = (id: string) => `${new URL(SITE_URL).host}/profile/${id}`;

const describePlan = (
  plan: SharedPlan
): Pick<Metadata, "description" | "title"> => {
  const { advancedCredits, totalCourses, totalCredits } = evaluateProfile(
    asProfile(plan.terms)
  );
  const names = MASTER_PROGRAM_TERMS.filter(
    (term) => plan.terms[term].length > 0
  ).map(
    (term) =>
      `Term ${termNumber(term, plan.programme?.kind ?? "civilingenjör")}: ${plan.terms[term].map(({ name }) => name).join(", ")}.`
  );
  return {
    description: `${describeSum(totalCredits, advancedCredits)}. ${names.join(" ")}`,
    title:
      plan.name ??
      `${countCourses(totalCourses)}${plan.programme ? ` in ${plan.programme.name}` : ""}`,
  };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = readAddress((await params).id);
  const plan = await openPlan(id);
  const words =
    plan && typeof plan === "object"
      ? describePlan(plan)
      : { description: undefined, title: "A shared plan" };
  return {
    ...words,
    alternates: { canonical: null },
    openGraph: {
      ...words,
      siteName: "LiTHePlan",
      type: "website",
    } as Metadata["openGraph"],
    robots: { index: false },
    twitter: { ...words, card: "summary_large_image" } as Metadata["twitter"],
  };
}

async function SavedPlan({ id }: { id: string }) {
  const plan = await openPlan(id);
  if (plan === null || plan === "missing") {
    return (
      <NoPlan
        title={
          <>
            This plan is gone
            <span className="light">or is no longer shared</span>
          </>
        }
      >
        <p>Whoever sent it can share it again with a new link.</p>
        <Ways />
      </NoPlan>
    );
  }
  if (plan === "unavailable") {
    return (
      <NoPlan
        title={
          <>
            Saved plans can’t be opened
            <span className="light">right now</span>
          </>
        }
      >
        <p>
          The plan isn’t lost. {/* A full reload, also without JavaScript. */}
          <a href={`/profile/${id}`}>Try again</a>, or plan your own meanwhile.
        </p>
        <Ways />
      </NoPlan>
    );
  }
  return <SharedPlanView address={addressOf(id)} plan={plan} />;
}

export default async function SharedPlanPage({ params }: Props) {
  const id = readAddress((await params).id);
  if (isSavedPlanId(id)) {
    return (
      <SitePage>
        {/* Without JavaScript the browser never moves the plan into its place. The layer comes before Tailwind's base,
            whose own rule for [hidden] is important too. The plan comes after the footer in the document. */}
        <noscript>
          <style>{`#opening{display:none}@layer theme{[hidden][id^="S:"]{display:block!important}}[id^="S:"]{--columns:2.5rem}body{display:flex;flex-direction:column}.site-footer{order:1}`}</style>
        </noscript>
        <Suspense
          fallback={<NoPlan id="opening" title="Opening the saved plan" />}
        >
          <SavedPlan id={id} />
        </Suspense>
      </SitePage>
    );
  }
  const plan = planFromLink(id);
  if (!plan) {
    notFound();
  }
  return (
    <SitePage>
      <SharedPlanView address={addressOf(id)} plan={plan} />
    </SitePage>
  );
}
