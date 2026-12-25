import Link from "next/link";
import { leftOut, programmes } from "@/components/courses/programme-list";
import { EarlyPlan } from "@/components/plan/early-plan";
import { getCourse, listedCourses } from "@/lib/catalogue";
import { EXAMPLE } from "./example";
import { OpenCount } from "./example-plan";
import { PlanBoard } from "./plan-board";
import { Start } from "./start";
import { StoryButton } from "./story-button";

/** The headline, the way in, and one term of a plan that is put together once. Scrolling draws back until the whole plan is seen. */
export function Opening() {
  const { moved } = EXAMPLE;
  return (
    <section className="landing-opening">
      <EarlyPlan />
      <noscript>
        <style>{".landing-story{display:none}"}</style>
      </noscript>
      <div className="landing-words wrap">
        <h1>
          Plan your <br className="landing-tall" />
          last <br className="landing-flat" />
          three <br className="landing-tall" />
          terms.
        </h1>
        <div className="landing-act">
          <p className="landing-sub">See which courses fit together at LiU.</p>
          <Start leftOut={leftOut} programmes={programmes} />
          <p className="landing-free">
            <Link href="/courses?all=1">
              All {listedCourses.length} courses
            </Link>{" "}
            <span>Free. No account.</span>
          </p>
        </div>
        <div className="landing-telling">
          <p>
            <span aria-hidden="true">Two courses at the same time.</span>
            <span aria-hidden="true">
              {getCourse(moved.id)?.name} also runs in term {moved.to}.
            </span>
            <span>
              <OpenCount />
            </span>
          </p>
          <StoryButton />
        </div>
      </div>
      <div className="landing-stage wrap">
        <h2>
          <span>See what fits</span> <span>before you choose.</span>
        </h2>
        <PlanBoard />
        <p className="landing-key">
          <span>
            <i /> avancerad nivå
          </span>
          <span>
            <i data-basic="" /> grundnivå
          </span>
          <span>
            <i data-open="" /> still open
          </span>
          <span>
            Period 1 at the left, period 2 at the right, block 1 to 4 down.
          </span>
        </p>
      </div>
    </section>
  );
}
