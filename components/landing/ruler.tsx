import Link from "next/link";
import type { CSSProperties } from "react";
import { joinWords } from "@/components/plan/places";
import { getProgramme } from "@/lib/catalogue";
import { EARLY_COURSES } from "@/lib/plan-goals";
import {
  MASTER_PROGRAM_MIN_ADVANCED_CREDITS,
  MASTER_PROGRAM_MIN_AREA_CREDITS,
  MASTER_PROGRAM_TARGET_CREDITS,
} from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import { shortenProgramme } from "@/lib/programme-search";
import { EXAMPLE, known, planOf } from "./example";

const PIECE = 6;

/** The example plan in pieces of 6 hp, in the order that the demands count them: huvudområde, avancerad nivå, the rest. */
export function measurePlan() {
  const evaluation = evaluateProfile(planOf(EXAMPLE.plan));
  const [{ area }] = evaluation.advancedByArea;
  const pieces = Object.values(EXAMPLE.plan)
    .flat()
    .map(known)
    .flatMap(({ credits, huvudomraden, id, level }) => {
      const isBasic = level === "grundnivå";
      const rank = Number(isBasic) * 2 + Number(!huvudomraden.includes(area));
      return Array.from({ length: credits / PIECE }, (_, index) => ({
        id,
        isBasic,
        key: `${id}-${index}`,
        rank,
      }));
    })
    .sort((a, b) => a.rank - b.rank);
  /** What doesn't count in that huvudområde. */
  const outside = pieces.flatMap(({ id, rank }) => (rank % 2 ? [id] : []));
  return { area, evaluation, outside: [...new Set(outside)], pieces };
}

const MEASURES = [
  {
    hp: MASTER_PROGRAM_MIN_AREA_CREDITS,
    words: "avancerad nivå in one huvudområde",
  },
  { hp: MASTER_PROGRAM_MIN_ADVANCED_CREDITS, words: "avancerad nivå" },
  { hp: MASTER_PROGRAM_TARGET_CREDITS, words: "in all" },
];

const early = Object.keys(EARLY_COURSES).map((code) =>
  shortenProgramme(getProgramme(code)?.name ?? code)
);

/** What the degree asks for, laid as a ruler along the plan's own pieces. */
export function Ruler() {
  const { area, outside, pieces } = measurePlan();
  const programme = getProgramme(EXAMPLE.programme);
  const profile = programme?.specialisations.find(
    ({ code }) => code === EXAMPLE.profile
  );
  return (
    <section className="ruler wrap">
      <h2>Is it enough for the degree?</h2>
      <div className="ruler-body">
        <p aria-hidden="true" className="ruler-pieces">
          {pieces.map(({ id, isBasic, key }) => (
            <span data-basic={isBasic ? "" : undefined} key={key}>
              {id}
            </span>
          ))}
        </p>
        <ul>
          {MEASURES.map(({ hp, words }) => (
            <li key={hp} style={{ "--pieces": hp / PIECE } as CSSProperties}>
              <b>{hp}</b> <span>hp {words}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="ruler-words">
        <p>
          Every piece is 6 hp, and{" "}
          {outside.length > 0 ? `all but ${joinWords(outside)}` : "all of them"}{" "}
          count in {area}. The thesis gives 30 of the 90 hp avancerad nivå in
          the degree, so courses give 60. In {joinWords(early)} 54 is enough.
        </p>
        <p>
          Every programme has rules of its own as well. This one asks for
          TDDD89, a course in optimisation and a whole profile, and the plan has
          them: the profile is {profile?.name}.{" "}
          <Link className="text-link" href={`/programme/${programme?.code}`}>
            Read the rules beside the courses
          </Link>
          , and ask your study counsellor before you apply.
        </p>
      </div>
    </section>
  );
}
