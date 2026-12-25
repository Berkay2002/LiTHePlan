"use client";

import { usePlan } from "@/components/plan/plan-provider";

/** Two words beside a course the reader has in their own plan as well. */
export function YoursToo({ id }: { id: string }) {
  const { termOf } = usePlan();
  return termOf(id) ? <span className="reader-yours">yours too</span> : null;
}
