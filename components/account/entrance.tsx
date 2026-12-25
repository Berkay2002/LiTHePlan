import type { ReactNode } from "react";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
import { accountsEnabled, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";
import { PlanHere } from "./plan-here";
import { PlansAside } from "./plans-aside";
import "./account.css";

/** The pages that lead into an account: the form, and the plan it is about. Without accounts, the way on. */
export function Entrance({
  children,
  intro,
  title,
}: {
  children?: ReactNode;
  intro?: ReactNode;
  title: string;
}) {
  return (
    <SitePage>
      <div className="wrap entrance">
        <div className="entrance-about">
          <h1 className="entrance-title">{title}</h1>
          {accountsEnabled ? (
            intro && <p>{intro}</p>
          ) : (
            <>
              <p>{SIGN_IN_UNAVAILABLE}</p>
              <div className="account-actions">
                <ButtonLink href="/profile/edit">My plan</ButtonLink>
              </div>
            </>
          )}
        </div>
        {accountsEnabled ? (
          <div className="entrance-form">
            <noscript>
              <p className="account-fault">
                Accounts need JavaScript, and it is off in this browser.
              </p>
            </noscript>
            {children}
          </div>
        ) : null}
        <div className="entrance-plan">
          <PlanHere />
          <PlansAside />
        </div>
      </div>
    </SitePage>
  );
}
