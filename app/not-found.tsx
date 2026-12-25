import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/a/site-footer";
import { SiteHeader } from "@/components/a/site-header";

export const metadata: Metadata = { title: "Nothing here" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="wrap lost" id="content">
        <div aria-hidden="true" className="lost-board">
          <span />
          <span />
          <span />
          <span className="lost-place">404</span>
          <span />
          <span />
          <span />
          <span />
        </div>
        <div>
          <h1>There is nothing in this place</h1>
          <p>
            The address may be mistyped, or the course may no longer be given.
          </p>
          <div className="plan-actions">
            <Link className="button" href="/">
              All courses
            </Link>
            <Link className="button button-quiet" href="/profile/edit">
              My plan
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
