"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { Sheet, useLeavingSheet } from "@/components/ui/sheet";
import {
  type AccountState,
  comparePlans,
  type PlacedCourse,
} from "@/lib/account-sync";
import { getAccountSync } from "@/lib/browser-account";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { kindOf, termNumber } from "@/lib/term-names";
import { PlanFigure } from "./plan-figure";
import { useAccount } from "./use-account";
import "./account.css";

type Question = NonNullable<AccountState["question"]>;

const answer = (choice: "mine" | "theirs") => () =>
  getAccountSync().answer(choice);
const decideLater = () => getAccountSync().postpone(true);

const showDate = (time: Date | string | null) =>
  time
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(time))
    : "";

const Term = ({ term }: { term: MasterProgramTerm }) => (
  <span>Term {termNumber(term, kindOf(usePlan().programme))}</span>
);

function Shared({ shared }: { shared: PlacedCourse[] }) {
  if (shared.length === 0) {
    return (
      <p className="which-both">The two plans have no course in common.</p>
    );
  }
  return (
    <dl className="which-both">
      <dt>In both</dt>
      {MASTER_PROGRAM_TERMS.map((term) => {
        const codes = shared.filter((one) => one.term === term);
        return codes.length > 0 ? (
          <dd key={term}>
            <Term term={term} />
            {codes.map(({ course }) => course.id).join(", ")}
          </dd>
        ) : null;
      })}
    </dl>
  );
}

function Side({
  credits,
  date,
  only,
  shared,
  title,
}: {
  credits: number;
  date: string;
  only: PlacedCourse[];
  shared: PlacedCourse[];
  title: string;
}) {
  return (
    <section className="which-side">
      <h3>
        {title} <b>{credits} hp</b>
      </h3>
      <p className="which-date">{date}</p>
      <PlanFigure only={only} shared={shared} />
      <ul>
        {only.map(({ course, term }) => (
          <li key={`${term}-${course.id}`}>
            <b>{course.id}</b> <Term term={term} />
            <small>{course.name}</small>
          </li>
        ))}
        {only.length === 0 ? (
          <li className="which-nothing">No other courses</li>
        ) : null}
      </ul>
    </section>
  );
}

/** A plan in this browser and an account without one: somebody else's plan, or the reason for the new account. */
function firstPlan({ mine }: Question, noRoom: boolean) {
  const courses = MASTER_PROGRAM_TERMS.flatMap((term) => mine.terms[term]);
  return (
    <Sheet
      description={`There is a plan in this browser with ${mine.metadata.total_credits} hp: ${courses.map(({ id }) => id).join(", ")}.`}
      footer={
        <>
          <Button onClick={answer("mine")}>Save it to my account</Button>
          <Button onClick={answer("theirs")} quiet>
            Start with an empty plan
          </Button>
        </>
      }
      onClose={decideLater}
      open
      title="Is this your plan?"
    >
      <p>{noRoom ? NO_ROOM : ASIDE}</p>
    </Sheet>
  );
}

const ASIDE =
  "With an empty plan, this one is put aside in this browser. You will find it on your account page.";
const NO_ROOM =
  "This browser has no room to put the other plan aside. Choose again, and it is gone for good.";

/** The one question about saving: this browser and the account have different plans, and only the student knows which counts. */
export function WhichPlan() {
  const { noRoomForCopy, postponed, question } = useAccount();

  const draw = () => {
    if (!question || postponed) {
      return null;
    }
    if (!question.theirs) {
      return firstPlan(question, noRoomForCopy);
    }
    const { mine, theirs } = question;
    const difference = comparePlans(mine, theirs.plan);
    return (
      <Sheet
        description={
          noRoomForCopy
            ? NO_ROOM
            : "This browser has one plan and your account has another. The one you don’t choose is put aside in this browser, on your account page."
        }
        footer={
          <div className="which-answers">
            {/* Each stands under its own plan, so it can be short on a phone */}
            <Button
              aria-label="Keep this browser’s plan"
              onClick={answer("mine")}
              quiet
            >
              <span className="which-short">This browser’s</span>
              <span className="which-long">Keep this browser’s plan</span>
            </Button>
            <Button
              aria-label="Use my account’s plan"
              onClick={answer("theirs")}
              quiet
            >
              <span className="which-short">My account’s</span>
              <span className="which-long">Use my account’s plan</span>
            </Button>
            <button className="text-link" onClick={decideLater} type="button">
              Decide later
            </button>
          </div>
        }
        onClose={decideLater}
        open
        title="Which plan do you want to keep?"
        wide
      >
        <Shared shared={difference.both} />
        <div className="which-sides">
          <Side
            credits={mine.metadata.total_credits}
            date={`Changed ${showDate(mine.updated_at)}`}
            only={difference.mine}
            shared={difference.both}
            title="In this browser"
          />
          <Side
            credits={theirs.plan.metadata.total_credits}
            date={`Saved ${showDate(theirs.updatedAt)}`}
            only={difference.theirs}
            shared={difference.both}
            title="In your account"
          />
        </div>
      </Sheet>
    );
  };
  return useLeavingSheet(draw());
}
