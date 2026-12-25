"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";

/** The code in the address. A not-found page isn't given the address in any other way. */
export const useCode = () =>
  `${useParams<{ courseId?: string }>().courseId ?? ""}`.toUpperCase();

/** What to say when an address has no course: `gone` for a course that was here, else `children`. */
export function GoneSwitch({
  children,
  codes,
  gone,
}: {
  children: ReactNode;
  codes: string[];
  gone: ReactNode;
}) {
  return codes.includes(useCode()) ? gone : children;
}
