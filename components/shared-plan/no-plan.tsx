import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { ReaderBoard } from "./reader-board";
import "./shared-plan.css";

/** Where to go from here when there is no plan to copy. */
export function Ways() {
  return (
    <div className="shared-ways">
      <ButtonLink href="/">Find courses</ButtonLink>
      <ButtonLink href="/profile/edit" quiet>
        My plan
      </ButtonLink>
    </div>
  );
}

/** The same page with nothing to put in it: three terms with every place open. */
export function NoPlan({
  children,
  id,
  title,
}: {
  children?: ReactNode;
  id?: string;
  title: ReactNode;
}) {
  return (
    <div className="no-plan" id={id}>
      <div className="wrap shared-head">
        <div className="shared-title">
          <h1>{title}</h1>
          {children}
        </div>
      </div>
      <div aria-hidden="true" className="wrap shared-terms">
        {MASTER_PROGRAM_TERMS.map((term) => (
          <ReaderBoard courses={[]} key={term} term={term} />
        ))}
      </div>
    </div>
  );
}
