import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoursePage } from "@/components/course-page/course-page";
import { SitePage } from "@/components/site/site-page";
import { catalogue, getCourse } from "@/lib/catalogue";

interface Props {
  params: Promise<{ courseId: string }>;
}

export const generateStaticParams = () =>
  catalogue.courses.map(({ id }) => ({ courseId: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = getCourse((await params).courseId.toUpperCase());
  return course
    ? {
        alternates: { canonical: `/course/${course.id}` },
        title: `${course.id} ${course.name}`,
      }
    : {};
}

export default async function Page({ params }: Props) {
  const course = getCourse((await params).courseId.toUpperCase());
  if (!course) {
    notFound();
  }
  return (
    <SitePage>
      <CoursePage course={course} />
    </SitePage>
  );
}
