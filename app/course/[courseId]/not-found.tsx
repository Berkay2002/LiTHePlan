import dynamic from "next/dynamic";
import NotFound from "@/app/not-found";
import { GoneSwitch } from "@/components/course-page/gone-switch";
import { UnknownCourse } from "@/components/course-page/unknown-course";
import { SitePage } from "@/components/site/site-page";
import removed from "@/data/removed-courses.json";

const LostWords = () => (
  <h1 className="wrap notice">
    This course isn’t on the site any more. Load the page again to see why.
  </h1>
);

const GoneCourse = dynamic(
  () =>
    import("@/components/course-page/gone-course").then(
      (m) => m.GoneCourse,
      () => LostWords
    ),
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
