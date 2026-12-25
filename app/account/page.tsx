import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { SitePage } from "@/components/site/site-page";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Your account",
};

export default function Page() {
  return (
    <SitePage>
      <AccountPage />
    </SitePage>
  );
}
