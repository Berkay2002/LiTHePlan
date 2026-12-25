import Link from "next/link";
import { Fragment } from "react";

const CODE = /\b([A-Z]{3,4}\d{2,3})\b/;

/** A course code, as a link when the course has a page here, and bold when it is in the student's plan. */
export function CourseCode({
  code,
  courses,
  planned,
}: {
  code: string;
  courses: Record<string, string>;
  planned?: ReadonlySet<string>;
}) {
  const isPlanned = planned?.has(code);
  const text = isPlanned ? (
    <b>
      {code}
      <span className="sr-only"> (in your plan)</span>
    </b>
  ) : (
    code
  );
  return code in courses ? (
    <Link className="rule-code" href={`/course/${code}`} prefetch={false}>
      {text}
    </Link>
  ) : (
    text
  );
}

/** A rule's words with the course codes in them as links. */
export function RuleWords({
  courses,
  planned,
  text,
}: {
  courses: Record<string, string>;
  planned?: ReadonlySet<string>;
  text: string;
}) {
  return text.split(CODE).map((part, index) =>
    index % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text
      <CourseCode code={part} courses={courses} key={index} planned={planned} />
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text
      <Fragment key={index}>{part}</Fragment>
    )
  );
}
