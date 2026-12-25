"use client";

import { useEffect, useState } from "react";
import { Logo } from "@/components/ui/logo";
import { PLAN_STORAGE_KEY } from "@/lib/plan-store";
import { anek } from "./fonts";
import "./globals.css";
import "@/components/states/states.css";

/** Stands in for the whole page, layout included, so it reads the theme and the plan by itself. */
export default function GlobalError() {
  const [hasPlan, setHasPlan] = useState(false);

  useEffect(() => {
    try {
      const theme = localStorage.getItem("theme");
      const isDark =
        theme === "dark" ||
        (theme !== "light" &&
          matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", isDark);
      setHasPlan(localStorage.getItem(PLAN_STORAGE_KEY) !== null);
    } catch {
      // Without storage there is no theme to read and no plan to promise.
    }
  }, []);

  // Plain links: they load the whole site anew, and a router may be what broke.
  return (
    <html className={anek.variable} lang="en">
      <body>
        <title>LiTHePlan stopped working</title>
        <header className="wrap site-header">
          <a aria-label="LiTHePlan, start page" href="/">
            <Logo />
          </a>
        </header>
        <main className="wrap state">
          <div className="state-words">
            <h1>LiTHePlan stopped working</h1>
            <p>
              {hasPlan
                ? "Your plan is still saved in this browser. "
                : "Load the page again. "}
              If it keeps happening, start from the course list.
            </p>
            <div className="state-actions">
              <button
                className="button"
                onClick={() => window.location.reload()}
                type="button"
              >
                Load the page again
              </button>
              <a className="button button-quiet" href="/courses">
                All courses
              </a>
            </div>
          </div>
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <p>Unofficial, and not affiliated with Linköping University.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
