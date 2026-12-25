import type { Metadata } from "next";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
import { SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = { title: "Create an account" };

// shortcut: a plain page until page/account is merged
export default function SignupPage() {
  return (
    <SitePage>
      <div className="wrap page-text">
        <h1>Create an account</h1>
        <p>{SIGN_IN_UNAVAILABLE}</p>
        <ButtonLink href="/">All courses</ButtonLink>
      </div>
    </SitePage>
  );
}
