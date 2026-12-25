import Link from "next/link";
import type { CSSProperties } from "react";
import { programmes } from "@/components/courses/programme-list";
import { shortenProgramme } from "@/lib/programme-search";

const GROUPS = [
  { kind: "civilingenjör", name: "Civilingenjör" },
  { kind: "master", name: "Master’s programmes" },
] as const;

/** Every programme with its courses as lines, one each, so that the eye can compare them. */
export function EveryProgramme() {
  return (
    <section className="every wrap" id="programmes">
      <h2>{programmes.length} programmes, one line for every course.</h2>
      <div className="every-groups">
        {GROUPS.map(({ kind, name }) => (
          <div key={kind}>
            <h3>{name}</h3>
            <ul>
              {programmes
                .filter((programme) => programme.kind === kind)
                .map((programme) => (
                  <li key={programme.code}>
                    <Link
                      href={`/programme/${programme.code}`}
                      prefetch={false}
                    >
                      <span>{shortenProgramme(programme.name)}</span>
                      <i
                        aria-hidden="true"
                        style={{ "--count": programme.count } as CSSProperties}
                      />
                      <b>
                        {programme.count}
                        <span className="sr-only"> courses</span>
                      </b>
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
