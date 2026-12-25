"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { type ComponentType, useState } from "react";
import { AccountLink } from "@/components/account/account-link";
import { Sheet } from "@/components/ui/sheet";

const THEMES = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "As my device", value: "system" },
] as const;

/** The header's menu on a phone: what doesn't stand beside its button already. */
export function SiteMenu({
  onClose,
  open,
}: {
  onClose: () => void;
  open: boolean;
}) {
  const pathname = usePathname();
  const { setTheme, theme } = useTheme();
  const [Finder, setFinder] = useState<ComponentType<{
    onClose: () => void;
  }> | null>(null);

  if (Finder) {
    return <Finder onClose={() => setFinder(null)} />;
  }

  // The planner has its own search field, always in sight.
  const hasSearch = document.getElementById("search") !== null;
  const find = () =>
    import("@/components/courses/finder-sheet").then(
      (module) => {
        onClose();
        // Once the menu has gone and given the focus back, or it would take it from the search field
        const show = () => {
          if (document.querySelector("[role=dialog]")) {
            setTimeout(show, 50);
          } else {
            setFinder(() => module.FinderSheet);
          }
        };
        show();
      },
      // Without a network there is nothing to open
      onClose
    );

  return (
    <Sheet onClose={onClose} open={open} title="Menu">
      <ul className="menu-links">
        {hasSearch ? null : (
          <li>
            <button onClick={find} type="button">
              Find a course
            </button>
          </li>
        )}
        {/* With very large text the header has no room for this one. */}
        <li className="menu-courses">
          <Link href="/courses" onClick={onClose}>
            Courses
          </Link>
        </li>
        <li>
          <Link
            aria-current={pathname === "/about" ? "page" : undefined}
            href="/about"
            onClick={onClose}
          >
            How it works
          </Link>
        </li>
        <li>
          <AccountLink onClick={onClose} />
        </li>
      </ul>
      <fieldset className="field">
        <legend>Colours</legend>
        <div className="choices">
          {THEMES.map(({ label, value }) => (
            <button
              aria-pressed={theme === value}
              className="choice"
              key={value}
              onClick={() => setTheme(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
    </Sheet>
  );
}
