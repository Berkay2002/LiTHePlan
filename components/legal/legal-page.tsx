import type { ReactNode } from "react";
import { SitePage } from "@/components/site/site-page";
import { REPOSITORY_URL } from "@/lib/site";
import "./legal.css";

/** The way to write to the site's maker without writing in public. */
export const PRIVATE_MESSAGE = `${REPOSITORY_URL}/security/advisories/new`;

export function LegalPage({
  children,
  intro,
  title,
}: {
  children: ReactNode;
  intro: string;
  title: string;
}) {
  return (
    <SitePage>
      <div className="wrap legal">
        <header>
          <h1>{title}</h1>
          <p className="legal-intro">{intro}</p>
        </header>
        {children}
      </div>
    </SitePage>
  );
}

export function LegalPart({
  children,
  light,
  title,
}: {
  children: ReactNode;
  /** The second half of the heading, in thin letters. */
  light: string;
  title: string;
}) {
  return (
    <section>
      <h2>
        {title} <span>{light}</span>
      </h2>
      <div>{children}</div>
    </section>
  );
}
