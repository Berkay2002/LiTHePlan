import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CourseData } from "@/components/course-page/course-data";
import { CoursePage } from "@/components/course-page/course-page";
import { joinWords } from "@/components/plan/places";
import { SitePage } from "@/components/site/site-page";
import removed from "@/data/removed-courses.json";
import { catalogue, getCourse } from "@/lib/catalogue";

interface Props {
  params: Promise<{ courseId: string }>;
}

export const generateStaticParams = () =>
  catalogue.courses.map(({ id }) => ({ courseId: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).courseId.toUpperCase();
  const course = getCourse(code);
  if (!course) {
    const gone = removed.find((one) => one.code === code);
    return { title: gone ? `${code} ${gone.name}` : "Page not found" };
  }
  const title = `${course.id} ${course.name}`;
  const seasons = [...new Set(course.offerings.map(({ term }) => term))].map(
    (term) => catalogue.terms[term].toLowerCase()
  );
  const description = `${course.name} (${course.id}) at Linköping University: ${course.credits} hp, ${course.level}, given in ${joinWords(seasons)}. Its timetable blocks, examination, programmes and the courses that fit beside it.`;
  return {
    alternates: { canonical: `/course/${course.id}` },
    description,
    openGraph: {
      description,
      siteName: "LiTHePlan",
      title,
      type: "website",
      url: `/course/${course.id}`,
    },
    title,
    twitter: { card: "summary_large_image", description, title },
  };
}

export default async function Page({ params }: Props) {
  const { courseId } = await params;
  const code = courseId.toUpperCase();
  const course = getCourse(code);
  if (course && courseId !== code) {
    permanentRedirect(`/course/${code}`);
  }
  if (!course) {
    // 404 and not 410: some of these courses come back when the plans of the next year do
    notFound();
  }
  return (
    <SitePage>
      <CourseData course={course} />
      <CoursePage course={course} />
    </SitePage>
  );
}
