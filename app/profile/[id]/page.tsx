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
import { isSavedPlanId, loadSavedPlan } from "@/lib/saved-plan";
import { planFromLink, planFromRow, type SharedPlan } from "@/lib/shared-plan";
import { termNumber } from "@/lib/term-names";

interface Props {
  params: Promise<{ id: string }>;
}

const readAddress = async (params: Props["params"]): Promise<string> => {
  const { id } = await params;
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
};

type Answer = SharedPlan | "missing" | "unavailable";

const openSavedPlan = async (id: string): Promise<Answer> => {
  const answer = await loadSavedPlan(id);
  if (answer.status !== "found") {
    return answer.status;
  }
  return planFromRow(answer.row) ?? "missing";
};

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
  const id = await readAddress(params);
  const plan = isSavedPlanId(id) ? await openSavedPlan(id) : planFromLink(id);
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
  const plan = await openSavedPlan(id);
  if (plan === "missing") {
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
  return <SharedPlanView plan={plan} />;
}

export default async function SharedPlanPage({ params }: Props) {
  const id = await readAddress(params);
  if (isSavedPlanId(id)) {
    return (
      <SitePage>
        {/* Without JavaScript the browser never moves the plan into its place. */}
        <noscript>
          <style>{`#opening{display:none}[hidden][id^="S:"]{display:block!important}`}</style>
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
      <SharedPlanView plan={plan} />
    </SitePage>
  );
}
