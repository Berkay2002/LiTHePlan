import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalPage,
  LegalPart,
  PRIVATE_MESSAGE,
} from "@/components/legal/legal-page";
import { REPOSITORY_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  description:
    "What you can expect from LiTHePlan, a free and unofficial course planner.",
  title: "Terms",
};

export default function Page() {
  return (
    <LegalPage
      intro="A free site by a student, for students. This is what you can expect from it."
      title="Terms"
    >
      <LegalPart light="not the university’s" title="A planner">
        <p>
          A plan here is not an application. You apply for the courses yourself,
          and your programme’s syllabus and Studieinfo decide what counts. The
          site can be wrong or out of date: check there before you apply.
        </p>
      </LegalPart>
      <LegalPart light="one each" title="Your account">
        <p>
          Use an e-mail address of your own and a password you don’t use
          anywhere else. You can{" "}
          <Link className="underline" href="/account">
            delete the account
          </Link>{" "}
          whenever you want.
        </p>
        <p>
          Don’t try to get at other people’s accounts or to overload the site.
          An account used for that can be closed.
        </p>
      </LegalPart>
      <LegalPart light="no promises" title="As it is">
        <p>
          The site costs nothing and is looked after in spare time. It can be
          down, change or close, so keep your own note of a plan that matters.
        </p>
      </LegalPart>
      <LegalPart light="tell us" title="Something wrong?">
        <p>
          Write on{" "}
          <a className="underline" href={`${REPOSITORY_URL}/issues`}>
            GitHub
          </a>
          . What others shouldn’t read, send as{" "}
          <a className="underline" href={PRIVATE_MESSAGE}>
            a private message
          </a>
          .
        </p>
      </LegalPart>
    </LegalPage>
  );
}
