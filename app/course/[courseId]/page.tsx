import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/site/site-page";
import { ButtonLink } from "@/components/ui/button";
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

// shortcut: a plain page until page/course is merged
export default async function CoursePage({ params }: Props) {
  const course = getCourse((await params).courseId.toUpperCase());
  if (!course) {
    notFound();
  }
  return (
    <SitePage>
      <div className="wrap page-text">
        <h1>
          {course.id} <span className="light">{course.name}</span>
        </h1>
        <p>
          {course.credits} hp, {course.level}, {course.campus}. Given in term{" "}
          {course.term.join(" and ")}.
        </p>
        <p>
          <a className="text-link" href={course.url}>
            Syllabus on Studieinfo
          </a>
        </p>
        <ButtonLink href={`/?q=${course.id}`}>Find it in the list</ButtonLink>
      </div>
    </SitePage>
  );
}
