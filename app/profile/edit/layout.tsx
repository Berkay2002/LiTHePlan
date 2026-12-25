import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My plan",
  description:
    "Your courses for terms 7, 8 and 9: credits, levels and timetable blocks.",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: "https://litheplan.vercel.app/profile/edit",
  },
};

export default function ProfileEditLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
