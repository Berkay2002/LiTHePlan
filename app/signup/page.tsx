import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Entrance } from "@/components/account/entrance";
import { SignUp } from "@/components/account/sign-up";
import { readSessionUser } from "@/lib/account-session";
import { accountsEnabled } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Create an account",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  if (accountsEnabled && readSessionUser((await cookies()).toString())) {
    redirect("/account");
  }
  const { token_hash: tokenHash } = await searchParams;
  return (
    <Entrance
      intro="With an account there is a copy of your plan if you lose this browser, and you can open it on another device. Planning works without one."
      title="Create an account"
    >
      <SignUp tokenHash={tokenHash} />
    </Entrance>
  );
}
