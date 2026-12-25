import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComparePage } from "@/components/compare/compare-page";
import { SitePage } from "@/components/site/site-page";
import { compareHref, readCompared } from "@/lib/compare";

export const metadata: Metadata = {
  description:
    "Two to four courses beside each other: their times, hours, examination and content.",
  robots: { index: false },
  title: "Compare courses",
};

/** Where the form without JavaScript lands: it leads on to the comparison's own address. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { add, with: chosen } = await searchParams;
  const { codes, tooMany } = readCompared([chosen, add].flat().join(" "));
  if (codes.length > 0) {
    // One too many goes along, so that the page can say so
    redirect(`${compareHref(codes)}${tooMany.map((id) => `-${id}`).join("")}`);
  }
  return (
    <SitePage>
      <ComparePage courses={[]} notes={[]} />
    </SitePage>
  );
}
