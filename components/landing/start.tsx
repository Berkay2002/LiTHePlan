"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { type ComponentProps, useState } from "react";
import type { StartChoice } from "@/components/courses/start-choice";
import { usePlan } from "@/components/plan/plan-provider";
import { ButtonLink } from "@/components/ui/button";

/** The sheet and the list in it are 40 kB, so they come at the first press. */
const ProgrammeSheet = dynamic(
  () =>
    import("./programme-sheet").then(
      (module) => module.ProgrammeSheet,
      // Without a network the link below still leads to the list on the page
      () => () => null
    ),
  { loading: () => null }
);

/** The one thing to do here: choose a programme, or go on with the plan this browser has. */
export function Start(props: ComponentProps<typeof StartChoice>) {
  const { evaluation, plan } = usePlan();
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpened, setWasOpened] = useState(false);
  return (
    <div className="landing-start" data-read={plan ? "" : undefined}>
      {evaluation.totalCourses > 0 ? (
        <ButtonLink href="/profile/edit">Continue with your plan</ButtonLink>
      ) : (
        // biome-ignore lint/a11y/useValidAnchor: a way to the list at the end of the page; the sheet is the shorter one
        <a
          className="button"
          href="#programmes"
          onClick={(event) => {
            event.preventDefault();
            setWasOpened(true);
            setIsOpen(true);
          }}
        >
          Choose your programme
          <CaretDownIcon aria-hidden="true" size={20} weight="bold" />
        </a>
      )}
      {wasOpened ? (
        <ProgrammeSheet
          {...props}
          onClose={() => setIsOpen(false)}
          open={isOpen}
        />
      ) : null}
    </div>
  );
}
