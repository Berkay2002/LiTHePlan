import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** The frame of every page: header, main, footer. */
export function SitePage({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Without scripts neither the theme nor the menu can open; the footer has the links. */}
      <noscript>
        <style>{".site-header .icon-button { display: none }"}</style>
      </noscript>
      <SiteHeader />
      <main id="content">{children}</main>
      <SiteFooter />
    </>
  );
}
