import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { catalogue } from "@/lib/catalogue";
import type { Programme } from "@/types/course";

const LINKS = [
  { href: "/courses", label: "Courses" },
  { href: "/profile/edit", label: "My plan" },
  { href: "/compare", label: "Compare two courses" },
  { href: "/about", label: "How it works" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

const readOn = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(catalogue.builtAt));

const admitted = (kind: Programme["kind"]) =>
  catalogue.programmes
    .find((programme) => programme.kind === kind)
    ?.admission?.replace("HT", "autumn");

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <div>
          <Logo />
          <p>Unofficial, and not affiliated with Linköping University.</p>
        </div>
        <p>
          The courses were read on {readOn} from{" "}
          <a href={catalogue.source}>Studieinfo</a>, the university’s own pages:
          for engineers admitted in {admitted("civilingenjör")} and master’s
          students admitted in {admitted("master")}. Plans for coming terms can
          still change.
        </p>
        <p>
          The plan counts credits and finds courses that clash. It doesn’t know
          whether you meet a course’s entry requirements. Ask your study
          counsellor before you apply.
        </p>
        <ul className="footer-links">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} prefetch={false}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
