import type { ReactNode } from "react";
import { inEnglish } from "@/components/about/admission";
import { formatDate } from "@/components/shared-plan/words";
import { JsonLd } from "@/components/site/json-ld";
import { catalogue } from "@/lib/catalogue";
import { REPOSITORY_URL } from "@/lib/site";

const admittedToMaster = inEnglish(
  catalogue.programmes.find(({ kind }) => kind === "master")?.admission ?? ""
);

const QUESTIONS: {
  answer: string;
  /** Beside the answer on the page, where a link is of use. */
  link?: ReactNode;
  more: string;
  question: string;
}[] = [
  {
    answer: "No.",
    more: "Someone who studied at LiU made it. It is not affiliated with Linköping University.",
    question: "Is this official?",
  },
  {
    answer: "No.",
    link: (
      <a className="text-link" href={REPOSITORY_URL}>
        The code is open
      </a>
    ),
    more: "It is free.",
    question: "Does it cost anything?",
  },
  {
    answer: "No.",
    more: "Your plan is saved in your browser.",
    question: "Do I need an account?",
  },
  {
    answer: "Studieinfo.",
    link: (
      <a className="text-link" href={catalogue.source}>
        Open Studieinfo
      </a>
    ),
    more: `The university’s own pages, read on ${formatDate(catalogue.builtAt)}, for engineers admitted in ${inEnglish(catalogue.admission)} and master’s students admitted in ${admittedToMaster}. Plans for coming terms can still change.`,
    question: "Where do the courses come from?",
  },
  {
    answer: "Check them.",
    more: "It counts hp, levels, huvudområde and clashes. It doesn’t check entry requirements or your programme’s own rules. Ask your study counsellor before you apply.",
    question: "Can I trust the sums?",
  },
];

/** What a careful student asks first, answered in a word or two. */
export function Questions() {
  return (
    <section className="ask wrap">
      <JsonLd
        graph={[
          {
            "@type": "FAQPage",
            mainEntity: QUESTIONS.map(({ answer, more, question }) => ({
              "@type": "Question",
              acceptedAnswer: { "@type": "Answer", text: `${answer} ${more}` },
              name: question,
            })),
          },
        ]}
      />
      <h2 className="sr-only">Questions</h2>
      {QUESTIONS.map(({ answer, link, more, question }) => (
        <div key={question}>
          <h3>
            {question} <b>{answer}</b>
          </h3>
          <p>
            {more} {link}
          </p>
        </div>
      ))}
    </section>
  );
}
