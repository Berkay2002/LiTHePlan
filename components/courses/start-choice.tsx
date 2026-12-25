"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePlan } from "@/components/plan/plan-provider";
import type { LeftOutProgramme } from "@/lib/programme-search";
import { ProgrammeChoice, type ProgrammeOption } from "./programme-choice";

/** The choice of programme outside the planner: a press opens the planner with it. */
export function StartChoice({
  leftOut,
  programmes,
}: {
  leftOut: LeftOutProgramme[];
  programmes: ProgrammeOption[];
}) {
  const { needCourses } = usePlan();
  const router = useRouter();
  return (
    <ProgrammeChoice
      chosen={null}
      leftOut={leftOut}
      onChoose={(code) => router.push(`/courses?programme=${code}`)}
      // Whoever points at a programme is about to need the list
      onHover={needCourses}
      programmes={programmes}
    />
  );
}

/** Only for somebody who has a plan in this browser. */
export function ContinuePlan() {
  const { evaluation } = usePlan();
  return evaluation.totalCourses > 0 ? (
    <Link className="text-link" href="/profile/edit">
      Continue with your plan
    </Link>
  ) : null;
}
