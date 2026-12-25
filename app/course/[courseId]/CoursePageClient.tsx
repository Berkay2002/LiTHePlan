"use client";

import {
  AlertTriangle,
  BookOpen,
  ChevronUp,
  ExternalLink,
  GraduationCap,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConflictResolutionModal } from "@/components/course/ConflictResolutionModal";
import { CourseCard } from "@/components/course/CourseCard";
import { CourseCardSkeleton } from "@/components/course/CourseCardSkeleton";
import { CourseDataNote } from "@/components/course/CourseDataNote";
import { CourseHero } from "@/components/course/CourseHero";
import { CourseMetadataRow } from "@/components/course/CourseMetadataRow";
import { CourseOverview } from "@/components/course/CourseOverview";
import { ProgramsList } from "@/components/course/ProgramsList";
import { TermSelectionModal } from "@/components/course/TermSelectionModal";
import { PageLayout } from "@/components/layout/PageLayout";
import { useProfile } from "@/components/profile/ProfileContext";
import { CourseFAQSchema } from "@/components/seo/CourseFAQSchema";
import CourseStructuredData from "@/components/seo/CourseStructuredData";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useProfilePlanningCommand } from "@/hooks/useProfilePlanningCommand";
import { useResponsiveSidebar } from "@/hooks/useResponsiveSidebar";
import { fetchRelatedCourses, formatOffering } from "@/lib/course-utils";
import type { CourseProfileConflict } from "@/lib/profile-planning-command";
import type { CatalogueAbout, Course } from "@/types/course";

interface CoursePageClientProps {
  about: CatalogueAbout;
  course: Course;
  notice?: string;
  prerequisites?: string;
}

const RELATED_COURSE_SKELETON_KEYS = [
  "related-course-skeleton-1",
  "related-course-skeleton-2",
  "related-course-skeleton-3",
  "related-course-skeleton-4",
  "related-course-skeleton-5",
  "related-course-skeleton-6",
] as const;

const buildStableStringItems = (values: string[]) => {
  const occurrences = new Map<string, number>();

  return values.map((value) => {
    const occurrence = (occurrences.get(value) ?? 0) + 1;
    occurrences.set(value, occurrence);

    return {
      key: occurrence === 1 ? value : `${value}-${occurrence}`,
      value,
    };
  });
};

function CourseConflictWarning({
  conflicts,
}: {
  conflicts: CourseProfileConflict[];
}) {
  if (conflicts.length === 0) {
    return null;
  }

  return (
    <div className="bg-destructive/10 dark:bg-destructive/20 border border-destructive/30 dark:border-destructive/40 rounded-lg p-4 mb-6">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-destructive">Course Conflicts</p>
          <p className="text-sm text-destructive/90 dark:text-destructive/80 mt-1">
            This course conflicts with {conflicts.length} course
            {conflicts.length > 1 ? "s" : ""} in your profile:{" "}
            {conflicts
              .map((conflict) => conflict.conflictingCourseId)
              .join(", ")}
          </p>
        </div>
      </div>
    </div>
  );
}

function ExaminationSection({
  examination,
}: {
  examination: Course["examination"];
}) {
  if (!(Array.isArray(examination) && examination.length > 0)) {
    return null;
  }

  const examinationItems = buildStableStringItems(examination);

  return (
    <Card className="bg-background border-border">
      <CardHeader>
        <CardTitle className="text-foreground">Examination</CardTitle>
        <CardDescription>Assessment methods for this course</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {examinationItems.map((examItem) => (
            <Badge
              className="bg-muted/50 text-foreground border border-border/50 px-3 py-1.5 text-sm font-medium hover:bg-muted/70 transition-colors"
              key={examItem.key}
              variant="secondary"
            >
              {examItem.value}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function RelatedCoursesSection({
  course,
  isLoadingRelated,
  relatedCourses,
}: {
  course: Course;
  isLoadingRelated: boolean;
  relatedCourses: Course[];
}) {
  if (!isLoadingRelated && relatedCourses.length === 0) {
    return null;
  }

  const encodedSubjectArea = encodeURIComponent(
    (course.huvudomrade ?? "").split(",")[0].trim()
  );

  return (
    <div className="mt-12 mb-20 sm:mb-12">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Related Courses</h2>
        {!isLoadingRelated && relatedCourses.length > 0 && (
          <Link href={`/?huvudomraden=${encodedSubjectArea}`}>
            <Button size="sm" variant="outline">
              <ExternalLink className="h-4 w-4 mr-2" />
              View All Similar Courses
            </Button>
          </Link>
        )}
      </div>

      {isLoadingRelated ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] lg:gap-5">
          {RELATED_COURSE_SKELETON_KEYS.map((key) => (
            <CourseCardSkeleton key={key} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] lg:gap-5">
          {relatedCourses.map((relatedCourse) => (
            <CourseCard course={relatedCourse} key={relatedCourse.id} />
          ))}
        </div>
      )}
    </div>
  );
}

function CoursePageContent({
  about,
  course,
  notice,
  prerequisites,
}: CoursePageClientProps) {
  const { isOpen: sidebarOpen, setIsOpen: setSidebarOpen } =
    useResponsiveSidebar();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isLoadingRelated, setIsLoadingRelated] = useState(true);
  const [relatedCourses, setRelatedCourses] = useState<Course[]>([]);
  const { actionState, conflictModal, requestAdd, termModal } =
    useProfilePlanningCommand(course);
  const { profileLoading } = useProfile();
  const { conflicts, isPinned: isInProfile } = actionState;

  // Fetch related courses from API
  useEffect(() => {
    const loadRelatedCourses = async () => {
      setIsLoadingRelated(true);
      const courses = await fetchRelatedCourses(course.id);
      setRelatedCourses(courses);
      setIsLoadingRelated(false);
    };

    loadRelatedCourses();
  }, [course.id]);

  // Scroll to top handler
  useEffect(() => {
    const scroller =
      document.querySelector<HTMLElement>(
        "[data-slot='sidebar-inset'] > div"
      ) ?? window;

    const handleScroll = () => {
      const scrollY =
        scroller instanceof HTMLElement ? scroller.scrollTop : window.scrollY;
      setShowScrollTop(scrollY > 400);
    };

    scroller.addEventListener("scroll", handleScroll);
    return () => scroller.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    const scroller = document.querySelector<HTMLElement>(
      "[data-slot='sidebar-inset'] > div"
    );
    if (scroller) {
      scroller.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Truncate course name for mobile breadcrumb (increased from 30 to 45 chars for Swedish course names)
  const truncatedName =
    course.name.length > 45 ? `${course.name.slice(0, 45)}...` : course.name;

  // Combine programs and orientations
  const allPrograms = [...course.programs, ...(course.orientations || [])];

  return (
    <PageLayout
      breadcrumbs={
        <div className="container mx-auto px-4 pt-8">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/">Courses</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="max-w-[200px] sm:max-w-none truncate">
                  <span className="hidden sm:inline">{course.name}</span>
                  <span className="inline sm:hidden">{truncatedName}</span>
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      }
      onSidebarOpenChange={setSidebarOpen}
      sidebarOpen={sidebarOpen}
    >
      <CourseStructuredData course={course} />
      <CourseFAQSchema course={course} />

      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 pb-24 sm:pb-8">
          {/* Course Hero with CTA */}
          <CourseHero course={course}>
            <Button
              className="w-full sm:w-auto hidden sm:flex shadow-md hover:shadow-lg transition-shadow"
              disabled={isInProfile || profileLoading}
              onClick={requestAdd}
              size="lg"
            >
              <Plus className="h-5 w-5 mr-2" />
              {isInProfile ? "Added to Profile" : "Add to Profile"}
            </Button>
          </CourseHero>

          {/* Mobile Sticky CTA */}
          <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-background/95 backdrop-blur border-t border-border sm:hidden shadow-lg">
            <Button
              className="w-full shadow-md"
              disabled={isInProfile || profileLoading}
              onClick={requestAdd}
              size="lg"
            >
              <Plus className="h-5 w-5 mr-2" />
              {isInProfile ? "Added to Profile" : "Add to Profile"}
            </Button>
          </div>

          {/* Conflict Warning */}
          <CourseConflictWarning conflicts={conflicts} />

          {/* Course Content - Vertical Card Layout */}
          <div className="space-y-6">
            {/* Course Overview - SEO-optimized rich text content */}
            <CourseOverview course={course} prerequisites={prerequisites} />

            {/* Academic Information */}
            <Card className="bg-background border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <GraduationCap className="h-5 w-5 text-primary" />
                  Academic Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
                  <CourseMetadataRow
                    label="Examiner"
                    value={course.examinator}
                  />
                  <CourseMetadataRow
                    label="Credits"
                    value={`${course.credits} hp`}
                  />
                  <CourseMetadataRow
                    label="Study Director"
                    value={course.studierektor}
                  />
                  <CourseMetadataRow
                    label="Study Pace"
                    value={
                      typeof course.pace === "number"
                        ? `${course.pace * 100}%`
                        : course.pace
                    }
                  />
                  <CourseMetadataRow
                    label="Subject Area (Huvudområde)"
                    value={course.huvudomrade}
                  />
                  <CourseMetadataRow label="Level" value={course.level} />
                </div>
                <div className="pt-2 border-t border-border">
                  <a
                    className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors font-medium"
                    href={`https://studieinfo.liu.se/kurs/${course.id}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <ExternalLink className="h-4 w-4" />
                    View on LiU Official Site
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Examination */}
            <ExaminationSection examination={course.examination} />

            {/* Schedule Information */}
            <Card className="bg-background border-border">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <BookOpen className="h-5 w-5 text-primary" />
                  Schedule Information
                </CardTitle>
                <CardDescription>
                  When and where this course is offered
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
                  <CourseMetadataRow
                    label="Available Terms"
                    value={
                      Array.isArray(course.term)
                        ? course.term.join(", ")
                        : course.term
                    }
                  />
                  {course.offerings?.map((offering) => (
                    <CourseMetadataRow
                      key={JSON.stringify(offering)}
                      label={`Term ${offering.term} (${about.terms[offering.term]})`}
                      value={[
                        formatOffering(offering),
                        offering.campus,
                        offering.programmes &&
                          `for ${offering.programmes.join(", ")}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    />
                  ))}
                </div>
                <p className="mt-4 text-sm text-muted-foreground">
                  P is the period and B the timetable block. A period without a
                  block has no fixed place in the timetable.
                </p>
              </CardContent>
            </Card>

            {/* Programs */}
            {allPrograms.length > 0 && (
              <Card className="bg-background border-border">
                <CardHeader>
                  <CardTitle className="text-foreground">
                    Available in Programs
                  </CardTitle>
                  <CardDescription>
                    This course is available for students in{" "}
                    {allPrograms.length} program
                    {allPrograms.length > 1 ? "s" : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ProgramsList
                    orientations={course.orientations}
                    programs={course.programs}
                  />
                </CardContent>
              </Card>
            )}

            {/* Notes/Restrictions */}
            {(course.notes || notice) && (
              <Card className="bg-background border-border border-l-4 border-l-destructive">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-foreground">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Important Notes
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {course.notes && (
                    <p className="text-sm whitespace-pre-wrap text-foreground leading-relaxed">
                      {course.notes}
                    </p>
                  )}
                  {notice && (
                    <p className="text-sm whitespace-pre-wrap text-foreground leading-relaxed">
                      The university writes: {notice}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          <CourseDataNote about={about} className="mt-6" />

          <Separator className="my-8" />

          {/* Related Courses */}
          <RelatedCoursesSection
            course={course}
            isLoadingRelated={isLoadingRelated}
            relatedCourses={relatedCourses}
          />
        </div>
      </div>

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <Button
          aria-label="Scroll to top"
          className="fixed bottom-20 sm:bottom-8 right-8 z-40 shadow-lg"
          onClick={scrollToTop}
          size="icon"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}

      <TermSelectionModal {...termModal} />
      <ConflictResolutionModal {...conflictModal} />
    </PageLayout>
  );
}

export default function CoursePageClient(props: CoursePageClientProps) {
  return <CoursePageContent {...props} />;
}
