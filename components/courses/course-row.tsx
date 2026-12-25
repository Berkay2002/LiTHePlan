import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { memo } from "react";
import { capitalise, describeTime } from "@/components/plan/places";
import { CourseFigure } from "@/components/ui/figure";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import type { ListedCourse } from "@/types/course";
import "./courses.css";

export const CourseRow = memo(function Row({
  clashesWith,
  course,
  inTerm,
  onOpen,
  onToggle,
  taken,
  term,
}: {
  /** Codes of courses in the plan that use one of its places. */
  clashesWith: string;
  course: ListedCourse;
  inTerm: MasterProgramTerm | null;
  onOpen: (course: ListedCourse) => void;
  onToggle: (course: ListedCourse, row: HTMLElement | null) => void;
  /** The plan's own places in `term`, as "period-block". */
  taken: string;
  term: MasterProgramTerm;
}) {
  return (
    <li className="row" data-planned={inTerm ? "" : undefined}>
      <CourseFigure course={course} taken={taken} term={term} />
      <Link
        className="row-link"
        href={`/course/${course.id}`}
        onNavigate={(event) => {
          event.preventDefault();
          onOpen(course);
        }}
        prefetch={false}
      >
        <span className="row-code">{course.id}</span>
        <span className="row-name">{course.name}</span>
      </Link>
      <span className="row-facts">
        <span className="row-term">
          Term {inTerm ?? course.term.join(" or ")}
        </span>
        <span className="row-credits">{course.credits} hp</span>
        <span className="row-level">{course.level}</span>
      </span>
      <span className="row-when">
        <span className="row-time">
          {capitalise(describeTime(course, term))}
          {course.campus === "Linköping" ? null : `, ${course.campus}`}
        </span>
        {clashesWith ? (
          <span className="row-clash">Clashes with {clashesWith}</span>
        ) : null}
      </span>
      <button
        aria-label={
          inTerm
            ? `Remove ${course.id} from term ${inTerm}`
            : `Add ${course.id} to your plan`
        }
        aria-pressed={inTerm !== null}
        className="row-add"
        onClick={(event) => onToggle(course, event.currentTarget.closest("li"))}
        type="button"
      >
        {inTerm ? (
          <CheckIcon size={20} weight="bold" />
        ) : (
          <PlusIcon size={20} weight="bold" />
        )}
      </button>
    </li>
  );
});
