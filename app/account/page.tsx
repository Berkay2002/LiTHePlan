import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { Entrance } from "@/components/account/entrance";
import { SitePage } from "@/components/site/site-page";
import { accountsEnabled } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Your account",
};

export default function Page() {
  return accountsEnabled ? (
    <SitePage>
      <AccountPage />
    </SitePage>
  ) : (
    <Entrance title="Your account" />
  );
}
