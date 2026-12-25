"use client";

import { anek } from "./fonts";
import "./globals.css";

/** Stands in for the whole page, layout included, so it has nothing but its own words. */
export default function GlobalError() {
  return (
    <html className={anek.variable} lang="en">
      <body>
        <main className="wrap page-text">
          <h1>LiTHePlan stopped working</h1>
          <p>Your plan is still saved in this browser.</p>
          <a className="button" href="/">
            Load the page again
          </a>
        </main>
      </body>
    </html>
  );
}
