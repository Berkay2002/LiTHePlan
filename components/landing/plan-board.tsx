import Link from "next/link";
import type { CSSProperties } from "react";
import type { Piece } from "@/components/plan/places";
import { catalogue, getCourse } from "@/lib/catalogue";
import type { StudyBlock, StudyPeriod } from "@/lib/term-plan-schedule";
import { buildExample, EXAMPLE } from "./example";

const { moved } = EXAMPLE;

/** Seconds into the story at which each course comes down. A term comes as one wave, with a breath before the next. */
const landsAt = (termIndex: number, index: number) =>
  0.2 + termIndex * 0.5 + index * 0.16 - index * index * 0.012;

const roleOf = (id: string) => {
  if (id === moved.id) {
    return "moved";
  }
  return id === moved.rival ? "rival" : undefined;
};

const placeStyle = (period: StudyPeriod, block: StudyBlock, span = 1) => ({
  gridColumn: `${period} / span ${span}`,
  gridRow: block,
});

/** A course as a block with an edge: the top, and by `::before` and `::after` the front and the side that is seen. */
function CoursePiece({
  at,
  piece: { block, course, span, startsIn },
}: {
  at: number;
  piece: Piece;
}) {
  return (
    <div
      className="landing-piece"
      data-basic={course.level === "grundnivå" ? "" : undefined}
      data-period={startsIn}
      data-role={roleOf(course.id)}
      style={
        {
          "--at": `${at.toFixed(2)}s`,
          ...placeStyle(startsIn, block, span),
        } as CSSProperties
      }
    >
      <p className="landing-top">
        <b>{course.id}</b> <span>{course.name}</span>
      </p>
    </div>
  );
}

/**
 * The course that is moved, in the place where it stood first, and the two halves both are for as long as they want the
 * same place. All of it is gone when the story ends. The words beside the board tell it too.
 */
function Rivals({ piece }: { piece: Piece }) {
  return (
    <div
      aria-hidden="true"
      className="landing-rivals"
      style={placeStyle(piece.startsIn, piece.block)}
    >
      <CoursePiece
        at={0}
        piece={{ ...piece, course: getCourse(moved.id) ?? piece.course }}
      />
      {[moved.id, moved.rival].map((id) => (
        <div
          className="landing-piece landing-half"
          data-period={piece.startsIn}
          key={id}
        >
          <p className="landing-top">
            <b>{id}</b>
          </p>
        </div>
      ))}
    </div>
  );
}

/** The example plan: three terms of 2 periods x 4 blocks, drawn on the server. Its movement is in landing.css alone. */
export function PlanBoard() {
  const terms = buildExample();
  return (
    <div className="landing-board">
      {terms.map(({ open, pieces, term }, termIndex) => (
        <section className="landing-term" data-term={term} key={term}>
          <h3>
            Term {term} <span>{catalogue.terms[term]}</span>
          </h3>
          <div className="landing-places">
            {open.map(({ block, count, names, period }) => (
              <Link
                aria-label={`${count} courses fit in term ${term}, period ${period}, block ${block}`}
                className="landing-open"
                href={`/courses?term=${term}&period=${period}&block=${block}&fits=1`}
                key={`${period}-${block}`}
                prefetch={false}
                style={placeStyle(period, block)}
              >
                <b>
                  {count} <small>fit</small>
                </b>
                <span>{names}</span>
              </Link>
            ))}
            {pieces
              .filter(({ course }) => course.id === moved.rival)
              .map((piece) => (
                <Rivals key="rivals" piece={piece} />
              ))}
            {pieces.map((piece, index) => (
              <CoursePiece
                at={landsAt(termIndex, index)}
                key={`${piece.course.id}-${piece.startsIn}`}
                piece={piece}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export const countOpen = () =>
  buildExample().reduce((sum, { open }) => sum + open.length, 0);
