import dynamic from "next/dynamic";
import NotFound from "@/app/not-found";
import { GoneSwitch } from "@/components/course-page/gone-switch";
import { UnknownCourse } from "@/components/course-page/unknown-course";
import { SitePage } from "@/components/site/site-page";
import removed from "@/data/removed-courses.json";

const GoneCourse = dynamic(
  () =>
    import("@/components/course-page/gone-course").then((m) => m.GoneCourse),
  { loading: () => null }
);

export default function CourseNotFound() {
  return (
    <GoneSwitch
      codes={removed.map(({ code }) => code)}
      gone={
        <SitePage>
          <GoneCourse />
        </SitePage>
      }
    >
      <NotFound words={<UnknownCourse />} />
    </GoneSwitch>
  );
}
