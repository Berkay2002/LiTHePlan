// First: the order of the layers is set here, and every other stylesheet joins them
import "./globals.css";

import type { Metadata, Viewport } from "next";
import { AccountRoot } from "@/components/account/account-root";
import { Finder } from "@/components/courses/finder";
import { PlanProvider } from "@/components/plan/plan-provider";
import { PlanToasts } from "@/components/plan/plan-toasts";
import StructuredData from "@/components/site/structured-data";
import { ThemeColour } from "@/components/site/theme-colour";
import { ThemeProvider } from "@/components/site/theme-provider";
import { OfflineNote } from "@/components/states/offline-note";
import { Toaster } from "@/components/ui/toast";
import { catalogue } from "@/lib/catalogue";
import { COLOURS } from "@/lib/colours";
import { SITE_URL } from "@/lib/site";
import { anek } from "./fonts";

const MASTER_CODES = catalogue.programmes
  .filter(({ kind }) => kind === "master")
  .map(({ code }) => code);

const TITLE = "LiTHePlan: course planner for engineering students at LiU";
const DESCRIPTION = `Choose your courses for terms 7, 8 and 9 at Linköping University: ${catalogue.courses.length} courses with credits, level and timetable block. Free, unofficial, no account needed.`;

export const viewport: Viewport = {
  themeColor: [
    { color: COLOURS.light.ground, media: "(prefers-color-scheme: light)" },
    { color: COLOURS.dark.ground, media: "(prefers-color-scheme: dark)" },
  ],
  viewportFit: "cover",
};

/** Icons, manifest and share pictures come from the files beside this one. */
export const metadata: Metadata = {
  // Each page's own address, without the search in it.
  alternates: { canonical: "./" },
  appleWebApp: { title: "LiTHePlan" },
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  openGraph: {
    locale: "en_GB",
    siteName: "LiTHePlan",
    type: "website",
  },
  title: { default: TITLE, template: "%s | LiTHePlan" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html className={anek.variable} lang="en" suppressHydrationWarning>
      <head>
        <StructuredData />
      </head>
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableSystem
        >
          <ThemeColour />
          <PlanProvider>
            {children}
            <OfflineNote />
            <PlanToasts />
            <Finder />
            <AccountRoot masterCodes={MASTER_CODES} />
          </PlanProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
