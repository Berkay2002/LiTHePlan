"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { GROUND } from "@/lib/site";

/** The browser's own bar follows the device's theme; this makes it follow a theme chosen by hand too. */
export function ThemeColour() {
  const { theme } = useTheme();
  const pathname = usePathname();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page can bring new meta tags with it
  useEffect(() => {
    for (const meta of document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]'
    )) {
      const isDark =
        theme === "dark" || (theme !== "light" && meta.media.includes("dark"));
      meta.content = isDark ? GROUND.dark : GROUND.light;
    }
  }, [theme, pathname]);

  return null;
}
