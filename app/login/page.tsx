import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Entrance } from "@/components/account/entrance";
import { SignIn } from "@/components/account/sign-in";
import { readSessionUser } from "@/lib/account-session";
import { accountsEnabled } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Sign in",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string }>;
}) {
  if (accountsEnabled && readSessionUser((await cookies()).toString())) {
    redirect("/account");
  }
  const { problem } = await searchParams;
  return (
    <Entrance
      intro="An account keeps a copy of your plan, and you can open it on another device. Planning works without one."
      title="Sign in"
    >
      <SignIn problem={problem} />
    </Entrance>
  );
}
