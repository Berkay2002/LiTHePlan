"use client";

import { BookOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatSchedule } from "@/lib/course-utils";
import { EXAMINATION_MAPPING } from "@/lib/profile-constants";
import type { Course } from "@/types/course";

interface CourseOverviewProps {
  course: Course;
  prerequisites?: string;
}

/**
 * SEO-optimized course overview component
 * Generates 150-200 word description from course metadata for better search indexing
 */
export function CourseOverview({ course, prerequisites }: CourseOverviewProps) {
  // Build program context
  const programCount = course.programs.length;
  const topProgramsArray = course.programs.slice(0, 3);
  const topPrograms = topProgramsArray.join(", ");
  const programText =
    programCount > 0
      ? `This course is part of ${programCount} program${programCount > 1 ? "s" : ""} including ${topPrograms}${programCount > topProgramsArray.length ? ", and others" : ""}.`
      : "";

  // Format examination methods for readability (defensive check for runtime safety)
  const examinationMethods =
    Array.isArray(course.examination) && course.examination.length > 0
      ? course.examination
          .map((exam) => EXAMINATION_MAPPING[exam] || exam.toLowerCase())
          .join(", ")
      : "various assessment methods";

  // Format term information (defensive checks for runtime safety)
  const termsText =
    Array.isArray(course.term) && course.term.length > 0
      ? `term ${course.term.join(", ")}`
      : "term N/A";
  // Build subject area context
  const subjectText =
    course.huvudomrade && course.huvudomrade !== "Inget huvudområde"
      ? `The course covers ${course.huvudomrade.toLowerCase()} and provides essential knowledge in this field.`
      : "";

  // Build examiner context
  const examinerText = course.examinator
    ? `Taught by ${course.examinator}, this course provides comprehensive instruction and guidance.`
    : "";

  // Determine level context
  const levelContext =
    course.level === "avancerad nivå"
      ? "This advanced-level course is designed for master's students seeking specialized knowledge."
      : "This basic-level course provides foundational knowledge for undergraduate studies.";

  // Build orientation context if available
  const orientationText =
    course.orientations && course.orientations.length > 0
      ? `Students in ${course.orientations.slice(0, 2).join(" and ")} specializations will find this course particularly relevant.`
      : "";

  return (
    <Card className="bg-background border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <BookOpen className="h-5 w-5 text-primary" />
          Course Overview
        </CardTitle>
        <CardDescription>
          Comprehensive information about this course
        </CardDescription>
      </CardHeader>
      <CardContent className="prose prose-sm dark:prose-invert max-w-none">
        <p className="text-foreground leading-relaxed">
          <strong>
            {course.name} ({course.id})
          </strong>{" "}
          is a {course.credits}hp {course.level} course offered{" "}
          {course.campus === "Distans"
            ? "by Linköping University as distance teaching"
            : `at Linköping University's ${course.campus} campus`}
          . {levelContext} {programText}
        </p>

        <p className="text-foreground leading-relaxed">
          {subjectText} The course is assessed through {examinationMethods}.
          Students can take this course during {termsText}, at a study pace of{" "}
          {course.pace}: {formatSchedule(course)}.
        </p>

        <p className="text-foreground leading-relaxed">
          {orientationText} {examinerText}
        </p>

        {prerequisites ? (
          <>
            <p className="font-semibold text-foreground">
              Recommended prerequisites
            </p>
            <p className="whitespace-pre-line text-foreground leading-relaxed">
              {prerequisites}
            </p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
