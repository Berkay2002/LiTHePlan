import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { inEnglish } from "@/components/about/admission";
import { Degree } from "@/components/about/degree";
import { findExample } from "@/components/about/example";
import { ReadACourse } from "@/components/about/read-a-course";
import { joinWords } from "@/components/plan/places";
import { SitePage } from "@/components/site/site-page";
import rules from "@/data/programme-rules.json";
import { catalogue } from "@/lib/catalogue";
import { readGoals } from "@/lib/plan-goals";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_MIN_AREA_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
} from "@/lib/profile-constants";
import { shortenProgramme } from "@/lib/programme-search";
import { REPOSITORY_URL } from "@/lib/site";
import type { ProgrammeRules } from "@/types/programme-rules";
import "@/components/about/about.css";

export const metadata: Metadata = {
  description:
    "How LiTHePlan draws a course, what it checks in your plan and what it doesn’t, and where the course data comes from.",
  title: "How it works",
};

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

const mastersAdmission = catalogue.programmes.find(
  ({ kind }) => kind === "master"
)?.admission;

const goals = readGoals(rules as unknown as ProgrammeRules);
/** Master’s programmes that ask for 90 hp avancerad nivå without saying whether the thesis is in them. */
const unclear = catalogue.programmes
  .filter(
    ({ code, kind }) => kind === "master" && goals[code]?.advanced === null
  )
  .map(({ name }) => shortenProgramme(name));

const CHECKED = [
  `${MASTER_PROGRAM_TARGET_CREDITS} hp in all`,
  `${MASTER_PROGRAM_MIN_ADVANCED_CREDITS} hp avancerad nivå`,
  `${MASTER_PROGRAM_MIN_AREA_CREDITS} hp of them in one huvudområde`,
  "Courses that can’t both count in one degree",
  "Courses in the same block and period",
];

const NOT_CHECKED = [
  "The other rules of your programme",
  "A course’s entry requirements",
  "If a course from outside your programme can count",
  "Your courses from years 1 to 3",
];

export default function About() {
  const example = findExample();
  if (!example) {
    notFound();
  }
  const { course, fits, from, open, to } = example;
  const leftOut = catalogue.leftOut ?? [];

  return (
    <SitePage>
      <div className="wrap about">
        <h1>How it works</h1>

        <section className="about-read">
          <div className="about-words">
            <h2>A course is drawn as the time it takes</h2>
            <p>
              A term has two periods, and a period has four timetable blocks.{" "}
              {course.name} takes block {from} in period 1 and block {to} in
              period 2, so it stands in two places. It is still one course of{" "}
              {course.credits} hp.
            </p>
            <dl className="about-key">
              <dt>
                <span className="key-piece" />
              </dt>
              <dd>avancerad nivå</dd>
              <dt>
                <span className="key-piece" data-open="" />
              </dt>
              <dd>grundnivå</dd>
              <dt>
                <span className="key-count">{fits}</span>
              </dt>
              <dd>
                how many courses fit an open place, here block {open.block} in
                period {open.period}
              </dd>
              <dt>
                <span className="key-clash" />
              </dt>
              <dd>a clash: two courses in the same block and period</dd>
            </dl>
          </div>
          <ReadACourse course={course} from={from} to={to} />
        </section>

        <section>
          <h2>Why 90 hp, and why 60</h2>
          <Degree />
          <div className="degree-words">
            <p>
              A five-year engineering degree is 300 hp, and you plan 90 of them
              here. At least 90 hp of the degree has to be avancerad nivå, the
              filled pieces. The thesis gives 30, so your courses must give the
              other 60. In Chemical Biology and Engineering Mathematics, a
              compulsory course in term 6 already gives 6 of them.
            </p>
            <p>
              A two-year master’s programme is 120 hp. You plan terms 1, 2 and
              3, and the thesis is term 4. The same sums hold
              {unclear.length > 0
                ? `, but the rules of ${joinWords(unclear)} don’t say whether the thesis counts as avancerad nivå`
                : null}
              .
            </p>
          </div>
        </section>

        <section>
          <div className="checks">
            <div className="checks-done">
              <h2>What it checks</h2>
              <ul>
                {CHECKED.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </div>
            <div className="checks-open">
              <h2>What it doesn’t check</h2>
              <ul>
                {NOT_CHECKED.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
              <p className="checks-after">
                Choose your programme on{" "}
                <Link className="text-link" href="/profile/edit">
                  My plan
                </Link>{" "}
                to read its own rules. Ask your study counsellor before you
                apply.
              </p>
            </div>
          </div>
        </section>

        <section className="about-data">
          <h2 className="sr-only">Where the courses come from</h2>
          <p className="about-count">
            <b>{catalogue.courses.length}</b> courses in{" "}
            {catalogue.programmes.length} programmes
          </p>
          <p>
            Read on {readOn} from{" "}
            <a className="text-link" href={catalogue.source}>
              Studieinfo
            </a>
            , the university’s own pages. The plans are for students admitted in{" "}
            {inEnglish(catalogue.admission)}
            {mastersAdmission
              ? `, and in ${inEnglish(mastersAdmission)} for master’s programmes`
              : null}
            . They are preliminary and can change.
          </p>
          {leftOut.length > 0 ? (
            <details className="left-out">
              <summary>{leftOut.length} programmes are missing</summary>
              <ul>
                {leftOut.map(({ code, insteadOf, name, reason }) => (
                  <li key={code}>
                    <b>{code}</b>
                    <span>{name}</span>
                    <span>
                      {inEnglish(reason)}
                      {insteadOf ? ` ${insteadOf} is nearly the same.` : null}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        <div className="about-rest">
          <section>
            <h2>Your plan</h2>
            <p>
              It is saved in this browser, and in your account if you have one.
              A link you share holds the whole plan, so everyone who has the
              link can see it.
            </p>
          </section>
          <section>
            <h2>Unofficial</h2>
            <p>
              LiTHePlan is not affiliated with Linköping University. It is free,
              and its code is open.{" "}
              <a className="text-link" href={`${REPOSITORY_URL}/issues`}>
                Report a fault on GitHub
              </a>
            </p>
          </section>
        </div>
      </div>
    </SitePage>
  );
}
