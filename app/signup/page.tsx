import type { Metadata } from "next";
import { Entrance } from "@/components/account/entrance";
import { SignUp } from "@/components/account/sign-up";
import { accountsEnabled, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Create an account",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { token_hash: tokenHash } = await searchParams;
  return (
    <Entrance
      intro="With an account your plan is safe if you lose this browser, and you can open it on another device. Planning works without one."
      title="Create an account"
      withPlan
    >
      {accountsEnabled ? (
        <SignUp tokenHash={tokenHash} />
      ) : (
        <p>{SIGN_IN_UNAVAILABLE}</p>
      )}
    </Entrance>
  );
}
