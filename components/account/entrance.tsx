import type { ReactNode } from "react";
import { SitePage } from "@/components/site/site-page";
import { HereOnly } from "./here-only";
import "./account.css";

/** The pages that lead into an account: what it is about to the left, the form to the right. */
export function Entrance({
  children,
  intro,
  title,
  withPlan,
}: {
  children: ReactNode;
  intro: ReactNode;
  title: string;
  /** Tells how much is planned in this browser and nowhere else. */
  withPlan?: boolean;
}) {
  return (
    <SitePage>
      <div className="wrap entrance">
        <div className="entrance-about">
          <h1 className="entrance-title">{title}</h1>
          {intro ? <p>{intro}</p> : null}
        </div>
        <div className="entrance-form">
          <noscript>
            <p className="account-fault">
              Accounts need JavaScript, and it is off in this browser.
            </p>
          </noscript>
          {children}
        </div>
        {withPlan ? <HereOnly /> : null}
      </div>
    </SitePage>
  );
}
