import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { ComparePage } from "@/components/compare/compare-page";
import { describeVerdict, forStudent } from "@/components/compare/words";
import { joinWords } from "@/components/plan/places";
import { SitePage } from "@/components/site/site-page";
import { getCourse, listedById } from "@/lib/catalogue";
import { compareHref, readCompared } from "@/lib/compare";
import { removedCourses } from "@/lib/removed-courses";

interface Props {
  params: Promise<{ codes: string }>;
}

const readAddress = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const readCourses = async (params: Props["params"]) => {
  const segment = readAddress((await params).codes);
  const compared = readCompared(segment);
  return {
    ...compared,
    courses: compared.codes.flatMap((code) => getCourse(code) ?? []),
    segment,
  };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courses } = await readCourses(params);
  if (courses.length === 0) {
    return { robots: { index: false }, title: "Compare courses" };
  }
  const listed = courses.flatMap(({ id }) => listedById.get(id) ?? []);
  const student = forStudent(listed, null);
  const { how, title: answer } = describeVerdict(
    student.courses,
    student.nameTerm
  );
  const words = {
    description: `${courses.map(({ id, name }) => `${id} ${name}`).join(", ")}. ${courses.length > 1 ? `${answer}: ${how}. ` : ""}Hours, examination and content side by side.`,
    title: `${joinWords(courses.map(({ id }) => id))} compared`,
  };
  return {
    ...words,
    alternates: { canonical: null },
    openGraph: {
      ...words,
      siteName: "LiTHePlan",
      type: "website",
    } as Metadata["openGraph"],
    robots: { index: false },
    twitter: { ...words, card: "summary_large_image" } as Metadata["twitter"],
  };
}

export default async function Page({ params }: Props) {
  const { codes, courses, repeated, segment, tooMany } =
    await readCourses(params);
  // Small letters only: everything else about the address is told on the page
  if (segment !== segment.toUpperCase() && courses.length === codes.length) {
    permanentRedirect(compareHref(codes));
  }
  const notes = [
    ...codes
      .filter((code) => !getCourse(code))
      .map((code) => {
        const gone = removedCourses.find((one) => one.code === code);
        return gone
          ? `${code} ${gone.name} isn’t in the course list any more. ${gone.reason.replaceAll("'", "’")}`
          : `No course here has the code ${code}.`;
      }),
    ...(repeated.length > 0
      ? [
          `${joinWords(repeated)} stood more than once in the link and ${repeated.length === 1 ? "is" : "are"} shown once.`,
        ]
      : []),
    ...(tooMany.length > 0
      ? [
          `Four at a time: ${joinWords(tooMany)} ${tooMany.length === 1 ? "is" : "are"} left out.`,
        ]
      : []),
  ];
  return (
    <SitePage>
      <ComparePage courses={courses} notes={notes} />
    </SitePage>
  );
}
