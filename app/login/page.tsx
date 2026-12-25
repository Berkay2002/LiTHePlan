import type { Metadata } from "next";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
import { SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = { title: "Sign in" };

// shortcut: a plain page until page/account is merged
export default function LoginPage() {
  return (
    <SitePage>
      <div className="wrap page-text">
        <h1>Sign in</h1>
        <p>{SIGN_IN_UNAVAILABLE}</p>
        <ButtonLink href="/">All courses</ButtonLink>
      </div>
    </SitePage>
  );
}
