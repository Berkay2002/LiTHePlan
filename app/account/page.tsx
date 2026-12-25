import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AccountPage } from "@/components/account/account-page";
import { Entrance } from "@/components/account/entrance";
import { SitePage } from "@/components/site/site-page";
import { readSessionUser } from "@/lib/account-session";
import { accountsEnabled } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Your account",
};

export default async function Page() {
  if (!accountsEnabled) {
    return <Entrance title="Your account" />;
  }
  if (!readSessionUser((await cookies()).toString())) {
    redirect("/login");
  }
  return (
    <SitePage>
      <AccountPage />
    </SitePage>
  );
}
