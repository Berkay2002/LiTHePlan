import type { Metadata } from "next";
import Link from "next/link";
import { LiThePlanLogo } from "@/components/LiThePlanLogo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-6 p-6">
      <LiThePlanLogo height={56} />
      <h1 className="font-bold text-2xl">This page doesn't exist</h1>
      <p className="text-muted-foreground">
        If you were looking for a course, it isn't in the programme plans that
        LiTHePlan lists right now. The university's own site shows whether it is
        still given.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">See all courses</Link>
        </Button>
        <Button asChild variant="outline">
          <a href="https://studieinfo.liu.se/en">Search studieinfo.liu.se</a>
        </Button>
      </div>
    </main>
  );
}
