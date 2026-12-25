import type { Metadata } from "next";
import { Entrance } from "@/components/account/entrance";
import { SignIn } from "@/components/account/sign-in";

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
      intro="An account keeps a copy of your plan, and you can open it on another device. Planning works without one."
      title="Sign in"
    >
      <SignIn problem={problem} />
    </Entrance>
  );
}
