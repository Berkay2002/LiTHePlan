import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { memo } from "react";
import { CourseFigure } from "@/components/ui/figure";
import { describeWhen } from "@/lib/course-words";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { termNumber } from "@/lib/term-names";
import type { ListedCourse, Programme } from "@/types/course";
import { describeElsewhere, type RowState } from "./row-state";

const USUAL_CREDITS = 6;

interface CourseRowProps extends RowState {
  course: ListedCourse;
  kind: Programme["kind"];
  onOpen: (course: ListedCourse) => void;
  /** Without it the row has no button. */
  onToggle?: (course: ListedCourse, row: HTMLElement | null) => void;
  /** "Compulsory" or "Voluntary, …" in the student's programme. */
  part?: string;
  programme: string | null;
  /** The plan's own places in `term`, as "period-block". */
  taken: string;
}

export const CourseRow = memo(function Row({
  clashesWith,
  course,
  excludedBy,
  inTerm,
  kind,
  onOpen,
  onToggle,
  part,
  programme,
  taken,
  term,
}: CourseRowProps) {
  const nameTerm = (value: MasterProgramTerm) => termNumber(value, kind);
  const place = course.offerings.find((offering) => offering.term === term);
  const campus = place?.campus ?? course.campus;
  return (
    <li className="row" data-planned={inTerm ? "" : undefined}>
      <CourseFigure course={course} taken={taken} term={term} />
      <Link
        className="row-link row-name"
        href={`/course/${course.id}`}
        onNavigate={(event) => {
          event.preventDefault();
          onOpen(course);
        }}
        prefetch={false}
      >
        {course.name}
      </Link>
      <span className="row-code">{course.id}</span>
      <span className="row-facts">
        <span
          className="row-credits"
          data-more={course.credits > USUAL_CREDITS ? "" : undefined}
        >
          {course.credits} hp
        </span>
        <span className="row-level" data-level={course.level}>
          {course.level}
        </span>
      </span>
      <span className="row-when">
        <span className="row-time">
          {describeWhen(course, term, nameTerm, programme)}
          {describeElsewhere(course, campus)}
        </span>
        {part ? <span className="row-part">{part}</span> : null}
        {inTerm ? (
          <span className="row-planned">
            In your plan, term {nameTerm(inTerm)}
          </span>
        ) : null}
        {clashesWith ? (
          <span className="row-clash">Clashes with {clashesWith}</span>
        ) : null}
        {excludedBy ? (
          <span className="row-part">Not together with {excludedBy}</span>
        ) : null}
      </span>
      {onToggle ? (
        <button
          aria-label={
            inTerm
              ? `Remove ${course.id} from term ${nameTerm(inTerm)}`
              : `Add ${course.id} to your plan`
          }
          aria-pressed={inTerm !== null}
          className="row-add"
          onClick={(event) =>
            onToggle(course, event.currentTarget.closest("li"))
          }
          type="button"
        >
          {inTerm ? (
            <CheckIcon size={20} weight="bold" />
          ) : (
            <PlusIcon size={22} weight="bold" />
          )}
        </button>
      ) : null}
    </li>
  );
});
