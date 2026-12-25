import type { Metadata } from "next";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
import "./not-found.css";

export const metadata: Metadata = { title: "Nothing here" };

export default function NotFound() {
  return (
    <SitePage>
      <div className="wrap lost">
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
          <div className="lost-actions">
            <ButtonLink href="/">All courses</ButtonLink>
            <ButtonLink href="/profile/edit" quiet>
              My plan
            </ButtonLink>
          </div>
        </div>
      </div>
    </SitePage>
  );
}
