import Link from "next/link";
import { leftOut, programmes } from "@/components/courses/programme-list";
import { ContinuePlan, StartChoice } from "@/components/courses/start-choice";
import { SitePage } from "@/components/site/site-page";
import { listedCourses } from "@/lib/catalogue";
import "@/components/courses/courses.css";

/** shortcut: a plain page until Berkay has chosen a landing page, which takes this file over. */
export default function Home() {
  return (
    <SitePage>
      <noscript>
        <style>{".left-out-list .text-link{display:none}"}</style>
      </noscript>
      <div className="wrap pt-6 pb-16 md:pt-10">
        <h1>Fit your last three terms.</h1>
        <p className="mt-2 mb-8 flex flex-wrap gap-x-6">
          <Link className="text-link" href="/courses?all=1">
            All {listedCourses.length} courses
          </Link>
          <ContinuePlan />
        </p>
        <h2>Which programme are you in?</h2>
        <StartChoice leftOut={leftOut} programmes={programmes} />
      </div>
    </SitePage>
  );
}
