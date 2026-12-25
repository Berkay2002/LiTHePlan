import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { catalogue } from "@/lib/catalogue";

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <div>
          <Logo />
          <p className="mt-4 max-w-[34ch]">
            Unofficial, and not affiliated with Linköping University.
          </p>
          <ul className="footer-links">
            <li>
              <Link href="/">Courses</Link>
            </li>
            <li>
              <Link href="/profile/edit">My plan</Link>
            </li>
            <li>
              <Link href="/login">Sign in</Link>
            </li>
            <li>
              <Link href="/privacy">Privacy</Link>
            </li>
            <li>
              <Link href="/terms">Terms</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>The course data</h2>
          <p>
            Read on {readOn} from{" "}
            <a href={catalogue.source}>
              Studieinfo, the university’s own pages
            </a>
            , for students admitted in{" "}
            {catalogue.admission.replace("HT", "autumn")}. Course plans for
            coming terms are preliminary and can change.
          </p>
        </div>
        <div>
          <h2>What the plan checks</h2>
          <p>
            90 hp in all, 60 hp of them avancerad nivå, courses that can’t be
            counted together, and courses that share a timetable block.
          </p>
          <p>
            It doesn’t check your programme’s own rules, or whether you meet a
            course’s entry requirements. Read your programme’s syllabus or ask
            your study counsellor before you apply.
          </p>
        </div>
      </div>
    </footer>
  );
}
