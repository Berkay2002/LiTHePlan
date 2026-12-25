// app/course/[courseId]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalogue, getCourse, listedCourses } from "@/lib/catalogue";
import type { Course } from "@/types/course";
import CoursePageClient from "./CoursePageClient";

const COURSE_NOT_FOUND_METADATA: Metadata = {
  title: "Course Not Found",
  description: "This course does not exist in our course list.",
  robots: {
    index: false,
    follow: false,
  },
};

const getLevelText = (level: Course["level"]) =>
  level === "avancerad nivå" ? "second-cycle" : "first-cycle";

function buildCourseDescription(course: Course, courseId: string) {
  const levelText = getLevelText(course.level);
  const subjectArea = course.huvudomrade
    ? course.huvudomrade.split(",")[0].trim()
    : "Engineering";
  const allPrograms = [...course.programs, ...(course.orientations ?? [])];
  const topPrograms = allPrograms.slice(0, 2);
  const baseParts = [
    `${course.name} (${courseId})`,
    `${course.credits}hp ${levelText} course`,
    subjectArea,
  ];
  const additionalParts = [
    `${course.campus} campus`,
    topPrograms.length > 0 ? topPrograms.join(", ") : null,
  ].filter((value): value is string => value !== null);

  let description = `${baseParts.join(" - ")}. ${additionalParts.join(". ")}`;

  if (description.length > 160) {
    if (topPrograms.length > 0) {
      description = `${baseParts.join(" - ")}. ${course.campus} campus`;
    }

    if (description.length > 160) {
      description = `${course.name} (${courseId}) - ${course.credits}hp ${levelText} course. ${course.campus} campus`;
    }

    if (description.length > 160) {
      description = `${description.substring(0, 157)}...`;
    }
  }

  if (description.length < 140 && course.examinator) {
    const withExaminer = `${description}. ${course.examinator}`;
    if (withExaminer.length <= 160) {
      return withExaminer;
    }
  }

  return description;
}

function buildCourseKeywords(course: Course, courseId: string) {
  return [
    courseId,
    course.name,
    `${course.name} ${courseId}`,
    "Linköping University",
    "Linköpings universitet",
    "LiU",
    "LiU course",
    "course planning",
    "master's program",
    course.level,
    course.campus,
    `${course.credits}hp`,
    ...course.programs,
    ...(course.orientations ?? []),
    ...(course.huvudomrade ? [course.huvudomrade] : []),
    ...course.examination,
    ...course.term.map((term: string) => `term ${term}`),
    ...(course.examinator
      ? [course.examinator, `${course.examinator} courses`]
      : []),
    ...(course.studierektor ? [course.studierektor] : []),
  ].join(", ");
}

// Every course page is built from the course file; no database is asked
export const generateStaticParams = () =>
  listedCourses.map((course) => ({ courseId: course.id }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseId: string }>;
}): Promise<Metadata> {
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";
  const { courseId } = await params;
  const course = getCourse(courseId);

  if (!course) {
    return COURSE_NOT_FOUND_METADATA;
  }

  const description = buildCourseDescription(course, courseId);
  const title = `${courseId} ${course.name} - LiTHePlan`;
  const keywords = buildCourseKeywords(course, courseId);

  return {
    title,
    description,
    keywords,
    openGraph: {
      title: `${title} - LiTHePlan`,
      description,
      type: "article",
      images: ["/web-app-manifest-512x512.png"],
      url: `${baseUrl}/course/${courseId}`,
      siteName: "LiTHePlan",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} - LiTHePlan`,
      description,
      images: ["/web-app-manifest-512x512.png"],
    },
    alternates: {
      canonical: `${baseUrl}/course/${courseId}`,
    },
  };
}

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  // The listed course goes into a guest's saved plan, so the long texts stay out of it
  const course = listedCourses.find((one) => one.id === courseId);

  if (!course) {
    notFound();
  }

  return (
    <CoursePageClient
      about={{
        admission: catalogue.admission,
        builtAt: catalogue.builtAt,
        source: catalogue.source,
        terms: catalogue.terms,
      }}
      course={course}
      notice={getCourse(courseId)?.specificInformation}
      prerequisites={getCourse(courseId)?.prerequisites}
    />
  );
}
