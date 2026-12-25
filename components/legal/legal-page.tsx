import type { ReactNode } from "react";
import { SitePage } from "@/components/site/site-page";
import "./legal.css";

/** The project's own page, and the way to write to its maker without writing in public. */
export const PROJECT = "https://github.com/Berkay2002/LiTHePlan";
export const PRIVATE_MESSAGE = `${PROJECT}/security/advisories/new`;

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
