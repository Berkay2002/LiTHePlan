"use client";

import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <SiteHeader />
      <main className="wrap page-text" id="content">
        <h1>This page stopped working</h1>
        <p>Your plan is still saved in this browser.</p>
        <Button onClick={reset}>Try again</Button>
      </main>
    </>
  );
}
