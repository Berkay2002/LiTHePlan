import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CourseData } from "@/components/course-page/course-data";
import { CoursePage } from "@/components/course-page/course-page";
import { joinWords } from "@/components/plan/places";
import { SitePage } from "@/components/site/site-page";
import { catalogue, getCourse } from "@/lib/catalogue";
import { removedCourses } from "@/lib/removed-courses";
import { describeCourse, titleCourse } from "@/lib/search-words";

interface Props {
  params: Promise<{ courseId: string }>;
}

export const generateStaticParams = () =>
  catalogue.courses.map(({ id }) => ({ courseId: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).courseId.toUpperCase();
  const course = getCourse(code);
  if (!course) {
    const gone = removedCourses.find((one) => one.code === code);
    return { title: gone ? `${code} ${gone.name}` : "Course not found" };
  }
  const seasons = [...new Set(course.offerings.map(({ term }) => term))].map(
    (term) => catalogue.terms[term].toLowerCase()
  );
  return {
    alternates: { canonical: `/course/${course.id}` },
    description: describeCourse(course, joinWords(seasons)),
    title: { absolute: titleCourse(course) },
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
