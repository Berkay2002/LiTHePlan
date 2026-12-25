"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { AccountLink } from "@/components/account/account-link";
import { Sheet } from "@/components/ui/sheet";
import { LINKS } from "./site-links";

const THEMES = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "As my device", value: "system" },
] as const;

/** The header's menu on a phone. */
export function SiteMenu({
  onClose,
  open,
}: {
  onClose: () => void;
  open: boolean;
}) {
  const pathname = usePathname();
  const { setTheme, theme } = useTheme();
  return (
    <Sheet onClose={onClose} open={open} title="Menu">
      <ul className="menu-links">
        {LINKS.map(({ href, label }) => (
          <li key={href}>
            <Link
              aria-current={pathname === href ? "page" : undefined}
              href={href}
              onClick={onClose}
            >
              {label}
            </Link>
          </li>
        ))}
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
