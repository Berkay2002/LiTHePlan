import type { Metadata } from "next";
import { Entrance } from "@/components/account/entrance";
import { SignIn } from "@/components/account/sign-in";
import { accountsEnabled, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Sign in",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string }>;
}) {
  const { problem } = await searchParams;
  return (
    <Entrance
      intro="An account keeps your plan safe and lets you open it on another device. Planning works without one."
      title="Sign in"
      withPlan
    >
      {accountsEnabled ? (
        <SignIn problem={problem} />
      ) : (
        <p>{SIGN_IN_UNAVAILABLE}</p>
      )}
    </Entrance>
  );
}
