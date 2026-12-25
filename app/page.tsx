import { leftOut, programmes } from "@/components/courses/programme-list";
import { Choice } from "@/components/landing/choice";
import { CloseUp } from "@/components/landing/close-up";
import { Ending } from "@/components/landing/ending";
import { EveryProgramme } from "@/components/landing/every-programme";
import {
  EXAMPLE,
  firstPlace,
  openPlaces,
  takenPlaces,
} from "@/components/landing/example";
import { ExamplePlan } from "@/components/landing/example-plan";
import { Find } from "@/components/landing/find";
import { shoulders } from "@/components/landing/font";
import { OnePlace } from "@/components/landing/one-place";
import { Opening } from "@/components/landing/opening";
import { Pair } from "@/components/landing/pair";
import { Questions } from "@/components/landing/questions";
import { Ruler } from "@/components/landing/ruler";
import { Send } from "@/components/landing/send";
import { SitePage } from "@/components/site/site-page";
import { getProgramme } from "@/lib/catalogue";
import "@/components/courses/courses.css";
import "@/components/landing/landing.css";
import "@/components/landing/parts.css";

export default function Home() {
  return (
    <SitePage>
      <div className={`landing ${shoulders.variable}`}>
        <ExamplePlan
          first={firstPlace.key}
          open={openPlaces}
          taken={takenPlaces}
        >
          <Opening />
          <OnePlace programme={getProgramme(EXAMPLE.programme)?.name ?? ""} />
        </ExamplePlan>
        <Find />
        <Pair />
        <CloseUp />
        <Choice />
        <Ruler />
        <Send />
        <EveryProgramme />
        <Questions />
        <Ending leftOut={leftOut} programmes={programmes} />
      </div>
    </SitePage>
  );
}
