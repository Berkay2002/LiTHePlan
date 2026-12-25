import dynamic from "next/dynamic";
import NotFound from "@/app/not-found";
import { GoneSwitch } from "@/components/course-page/gone-switch";
import { UnknownCourse } from "@/components/course-page/unknown-course";
import { SitePage } from "@/components/site/site-page";
import { listedById } from "@/lib/catalogue";
import { removedCourses } from "@/lib/removed-courses";

const GoneCourse = dynamic(
  () =>
    import("@/components/course-page/gone-course").then((m) => m.GoneCourse),
  { loading: () => null }
);

/** Only the few that take the place of another course: the page must not carry the whole list. */
const successors = removedCourses.flatMap(({ replacedBy }) => {
  const course = replacedBy ? listedById.get(replacedBy) : undefined;
  return course
    ? [{ id: course.id, level: course.level, name: course.name }]
    : [];
});

export default function CourseNotFound() {
  return (
    <GoneSwitch
      codes={removedCourses.map(({ code }) => code)}
      gone={
        <SitePage>
          <GoneCourse successors={successors} />
        </SitePage>
      }
    >
      <NotFound words={<UnknownCourse />} />
    </GoneSwitch>
  );
}
