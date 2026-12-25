"use client";

import { ListIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useState } from "react";
import { AccountLink } from "@/components/account/account-link";
import { Logo } from "@/components/ui/logo";
import { Sheet } from "@/components/ui/sheet";

const LINKS = [
  { href: "/", label: "Courses" },
  { href: "/profile/edit", label: "My plan" },
] as const;

const THEMES = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "As my device", value: "system" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme, theme } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <header className="site-header wrap">
      <a className="skip-link" href="#content">
        Skip to the content
      </a>
      <Link aria-label="LiTHePlan, all courses" href="/">
        <Logo />
      </Link>
      <nav aria-label="Main">
        {LINKS.map(({ href, label }) => (
          <Link
            aria-current={pathname === href ? "page" : undefined}
            className="nav-link"
            href={href}
            key={href}
          >
            {label}
          </Link>
        ))}
        <AccountLink className="nav-link max-md:hidden" />
        <button
          aria-label="Switch between light and dark"
          className="icon-button max-md:hidden"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          type="button"
        >
          <SunIcon className="hidden dark:block" size={22} weight="bold" />
          <MoonIcon className="dark:hidden" size={22} weight="bold" />
        </button>
        <button
          aria-label="Menu"
          className="icon-button md:hidden"
          onClick={() => setIsMenuOpen(true)}
          type="button"
        >
          <ListIcon size={24} weight="bold" />
        </button>
      </nav>
      <Sheet
        onClose={() => setIsMenuOpen(false)}
        open={isMenuOpen}
        title="Menu"
      >
        <ul className="menu-links">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                aria-current={pathname === href ? "page" : undefined}
                href={href}
                onClick={() => setIsMenuOpen(false)}
              >
                {label}
              </Link>
            </li>
          ))}
          <li>
            <AccountLink onClick={() => setIsMenuOpen(false)} />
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
    </header>
  );
}
