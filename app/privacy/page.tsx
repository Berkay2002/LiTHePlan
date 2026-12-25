import type { Metadata } from "next";
import Link from "next/link";
import { PlanHere } from "@/components/account/plan-here";
import {
  LegalPage,
  LegalPart,
  PRIVATE_MESSAGE,
} from "@/components/legal/legal-page";
import { REPOSITORY_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  description:
    "What LiTHePlan saves about you, where, and how you remove it. No advertising and no analytics.",
  title: "Privacy",
};

export default function Page() {
  return (
    <LegalPage
      intro="Nobody follows what you do here. There is no advertising and no analytics."
      title="Privacy"
    >
      <LegalPart light="for everyone" title="In your browser">
        <p>
          Your plan and earlier copies of it, the courses you marked as maybe,
          your programme, the theme you chose, and which account the plan
          belongs to. Clear the site’s data in your browser and they are gone.
          Until you close the tab, it also remembers the list you came from,
          with what you searched for.
        </p>
        <PlanHere />
        <p>
          A link that you share holds the plan’s course codes and your
          programme, and nothing else about you.
        </p>
      </LegalPart>
      <LegalPart light="if you make one" title="In your account">
        <dl>
          <div>
            <dt>Your email address</dt>
            <dd>To sign you in. It is never shown to others.</dd>
          </div>
          <div>
            <dt>Your password</dt>
            <dd>Scrambled, so that nobody can read it.</dd>
          </div>
          <div>
            <dt>Your plan</dt>
            <dd>
              Only you, and the person who runs the site, can open it. The
              exception is a plan saved on the old site: anyone who has its old
              link can open it, also after you change it.
            </dd>
          </div>
          <div>
            <dt>Your user name</dt>
            <dd>
              From the old site, or made from your email address. It isn’t used
              any more.
            </dd>
          </div>
          <div>
            <dt>Your name and picture from Google</dt>
            <dd>
              Google sends them when you sign in that way. The site doesn’t use
              them.
            </dd>
          </div>
          <div>
            <dt>When and from where you signed in</dt>
            <dd>
              The time, the network address and the kind of browser, to keep the
              account safe.
            </dd>
          </div>
        </dl>
        <p>
          While you are signed in, your browser keeps a cookie that says so.
          Signing in with Google, or asking for a link by email, leaves one
          more, which recognises you when you come back. The site has no others.
        </p>
      </LegalPart>
      <LegalPart light="who else handles it" title="Behind the site">
        <p>
          Vercel sends the pages to you, and Supabase stores the accounts. Both
          are companies that work for the site. Like every web server, theirs
          see your network address when you visit. Google takes part only if you
          sign in with Google.
        </p>
      </LegalPart>
      <LegalPart light="at any time" title="See it, change it, remove it">
        <p>
          <Link className="underline" href="/account">
            Your account page
          </Link>{" "}
          shows the plan, and deletes the account with everything in it, at
          once. Until then the account is kept.
        </p>
        <p>
          You can also ask for a copy, a correction or a removal, with{" "}
          <a className="underline" href={PRIVATE_MESSAGE}>
            a private message on GitHub
          </a>
          . The site is one person’s own project, made by the owner of{" "}
          <a className="underline" href={REPOSITORY_URL}>
            its GitHub page
          </a>
          , who is responsible for what is saved.
        </p>
        <p>
          The account is kept because you asked for it when you made it, which
          is the legal ground for saving these things. If you think they are
          handled wrongly, you can complain to{" "}
          <a className="underline" href="https://www.imy.se/en/">
            Integritetsskyddsmyndigheten
          </a>
          , the Swedish authority for privacy.
        </p>
      </LegalPart>
    </LegalPage>
  );
}
