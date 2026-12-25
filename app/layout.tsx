import type { Metadata, Viewport } from "next";
import { AccountRoot } from "@/components/account/account-root";
import { PlanProvider } from "@/components/plan/plan-provider";
import { PlanToasts } from "@/components/plan/plan-toasts";
import StructuredData from "@/components/site/structured-data";
import { ThemeProvider } from "@/components/site/theme-provider";
import { Toaster } from "@/components/ui/toast";
import { catalogue } from "@/lib/catalogue";
import { anek } from "./fonts";
import "./globals.css";

const MASTER_CODES = catalogue.programmes
  .filter(({ kind }) => kind === "master")
  .map(({ code }) => code);

const DESCRIPTION = `Unofficial course planner for engineering students at Linköping University: ${catalogue.courses.length} courses for terms 7, 8 and 9, with credits, levels and timetable blocks. Not affiliated with LiU.`;

export const viewport: Viewport = {
  themeColor: [
    { color: "#e0dedc", media: "(prefers-color-scheme: light)" },
    { color: "#2b2a2f", media: "(prefers-color-scheme: dark)" },
  ],
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app"
  ),
  title: {
    template: "%s | LiTHePlan",
    default: "LiTHePlan - Plan Your Master's Courses at Linköping University",
  },
  description: DESCRIPTION,
  keywords: [
    "Linköping University",
    "LiU",
    "course planner",
    "master program",
    "civilingenjör",
    "course planning",
    "academic profile",
    "engineering courses",
    "Sweden university",
    "course details",
    "course catalog",
    "course pages",
    "LiU courses",
  ],
  authors: [{ name: "LiTHePlan Team" }],
  alternates: {
    canonical: "https://litheplan.vercel.app",
  },
  icons: {
    icon: [
      { url: "/icon0.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon1.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    other: [{ rel: "mask-icon", url: "/icon0.svg", color: "#3e0a1c" }],
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "LiTHePlan - Unofficial Course Planner for Linköping University",
    description: DESCRIPTION,
    images: ["/web-app-manifest-512x512.png"],
    type: "website",
    locale: "en_US",
    siteName: "LiTHePlan",
    url: "https://litheplan.vercel.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "LiTHePlan - Unofficial Course Planner for Linköping University",
    description: DESCRIPTION,
    images: ["/web-app-manifest-512x512.png"],
  },
  other: {
    "msapplication-TileColor": "#3e0a1c",
    "msapplication-TileImage": "/web-app-manifest-192x192.png",
  },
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
          <PlanProvider>
            {children}
            <PlanToasts />
            <AccountRoot masterCodes={MASTER_CODES} />
          </PlanProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
