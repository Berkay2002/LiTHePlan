import { leftOut, programmes } from "@/components/courses/programme-list";
import { StartChoice } from "@/components/courses/start-choice";
import { shoulders } from "@/components/landing/font";
import { Opening } from "@/components/landing/opening";
import { SitePage } from "@/components/site/site-page";
import "@/components/courses/courses.css";
import "@/components/landing/landing.css";

export default function Home() {
  return (
    <SitePage>
      <noscript>
        <style>{".left-out-list .text-link{display:none}"}</style>
      </noscript>
      <div className={`landing ${shoulders.variable}`}>
        <Opening />
        <section className="wrap landing-programmes" id="programmes">
          <h2>Which programme are you in?</h2>
          <StartChoice leftOut={leftOut} programmes={programmes} />
        </section>
      </div>
    </SitePage>
  );
}
