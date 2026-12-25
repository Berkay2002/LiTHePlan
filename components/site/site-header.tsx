"use client";

import { ListIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { AccountLink } from "@/components/account/account-link";
import { Logo } from "@/components/ui/logo";
import { LINKS } from "./site-links";

/** Only a phone has the menu, and it comes after the page: the sheet behind it is 40 kB of script. */
const SiteMenu = dynamic(
  () =>
    import("./site-menu").then(
      (module) => module.SiteMenu,
      // shortcut: without a network the menu stays shut until the next visit, and the footer has the links; load it again at a press if that isn't enough
      () => () => null
    ),
  // Without this the whole page waits for the file, and what is typed meanwhile is lost
  { loading: () => null }
);

export function SiteHeader() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme, systemTheme } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hasMenu, setHasMenu] = useState(false);

  useEffect(() => {
    if (matchMedia("(min-width: 48rem)").matches) {
      return;
    }
    const wait = setTimeout(() => setHasMenu(true), 2000);
    return () => clearTimeout(wait);
  }, []);

  return (
    <header className="site-header wrap">
      <a className="skip-link" href="#content">
        Skip to the content
      </a>
      <Link aria-label="LiTHePlan, start page" href="/">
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
          // Back at what the device shows, the site follows the device again
          onClick={() =>
            setTheme(nextTheme === systemTheme ? "system" : nextTheme)
          }
          type="button"
        >
          <SunIcon className="hidden dark:block" size={22} weight="bold" />
          <MoonIcon className="dark:hidden" size={22} weight="bold" />
        </button>
        <button
          aria-label="Menu"
          className="icon-button md:hidden"
          onClick={() => {
            setHasMenu(true);
            setIsMenuOpen(true);
          }}
          type="button"
        >
          <ListIcon size={24} weight="bold" />
        </button>
      </nav>
      {hasMenu ? (
        <SiteMenu onClose={() => setIsMenuOpen(false)} open={isMenuOpen} />
      ) : null}
    </header>
  );
}
