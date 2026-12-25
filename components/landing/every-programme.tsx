import Link from "next/link";
import type { CSSProperties } from "react";
import { programmes } from "@/components/courses/programme-list";
import { shortenProgramme } from "@/lib/programme-search";

const GROUPS = [
  { kind: "civilingenjör", name: "Civilingenjör" },
  { kind: "master", name: "Master’s programmes" },
] as const;

/** Every programme, its name as large as its choice of courses. */
export function EveryProgramme() {
  return (
    <section className="every wrap" id="programmes">
      <h2>{programmes.length} programmes.</h2>
      <p>The larger the name, the more courses to choose from.</p>
      {GROUPS.map(({ kind, name }) => (
        <div key={kind}>
          <h3>{name}</h3>
          <ul>
            {programmes
              .filter((programme) => programme.kind === kind)
              .sort((a, b) => b.count - a.count)
              .map(({ code, count, name: programme }) => (
                <li key={code} style={{ "--count": count } as CSSProperties}>
                  <Link href={`/programme/${code}`} prefetch={false}>
                    {/* A number never stands alone on the next line */}
                    <span>{shortenProgramme(programme)}</span>
                    {"\u00a0"}
                    <b>
                      {count}
                      <span className="sr-only"> courses</span>
                    </b>
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
