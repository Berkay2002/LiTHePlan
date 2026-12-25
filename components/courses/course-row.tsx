import { BookmarkSimpleIcon, CheckIcon, PlusIcon } from "@phosphor-icons/react";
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
  isMaybe: boolean;
  /** The list holds nothing but Maybe courses, so its heading says it for all of them. */
  isMaybeList: boolean;
  kind: Programme["kind"];
  onMaybe: (id: string) => void;
  onOpen: (course: ListedCourse) => void;
  /** Without it the row has no buttons. */
  onToggle?: (course: ListedCourse, row: HTMLElement | null) => void;
  /** "Compulsory" or "Voluntary, …" in the student's programme. */
  part?: string;
  programme: string | null;
  showsHours: boolean;
  /** The other courses' places in `term`, as "period-block". */
  taken: string;
}

export const CourseRow = memo(function Row({
  clashesWith,
  course,
  drawn,
  excludedBy,
  inTerm,
  isMaybe,
  isMaybeList,
  kind,
  onMaybe,
  onOpen,
  onToggle,
  part,
  programme,
  showsHours,
  taken,
  term,
}: CourseRowProps) {
  const nameTerm = (value: MasterProgramTerm) => termNumber(value, kind);
  const place = course.offerings.find((offering) => offering.term === term);
  const campus = place?.campus ?? course.campus;
  return (
    <li
      className="row"
      data-maybe={isMaybe ? "" : undefined}
      data-planned={inTerm ? "" : undefined}
    >
      <CourseFigure course={drawn} taken={taken} term={term} />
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
        {showsHours ? (
          <span className="row-part">
            {course.hours?.scheduled
              ? `${course.hours.scheduled} hours scheduled`
              : "Hours not planned yet"}
          </span>
        ) : null}
        {part ? <span className="row-part">{part}</span> : null}
        {inTerm ? null : (
          <MaybeMark isMaybe={isMaybe} isMaybeList={isMaybeList} />
        )}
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
        <RowPresses
          course={course}
          inTerm={inTerm && nameTerm(inTerm)}
          isMaybe={isMaybe}
          onMaybe={onMaybe}
          onToggle={onToggle}
        />
      ) : null}
    </li>
  );
});

function MaybeMark({
  isMaybe,
  isMaybeList,
}: Pick<CourseRowProps, "isMaybe" | "isMaybeList">) {
  if (isMaybe === isMaybeList) {
    return null;
  }
  return (
    <span className="row-mark">
      {isMaybe ? (
        <>
          <BookmarkSimpleIcon aria-hidden="true" size={14} weight="fill" />
          Maybe
        </>
      ) : (
        "Taken off the list"
      )}
    </span>
  );
}

/** On a phone a course is marked by a swipe or in its sheet: two buttons in every row were too much there. */
function RowPresses({
  course,
  inTerm,
  isMaybe,
  onMaybe,
  onToggle,
}: Pick<CourseRowProps, "course" | "isMaybe" | "onMaybe"> & {
  /** The student's own number of the term it is planned in. */
  inTerm: number | null;
  onToggle: NonNullable<CourseRowProps["onToggle"]>;
}) {
  return (
    <span className="row-presses">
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
          <PlusIcon size={22} weight="bold" />
        )}
      </button>
      {inTerm ? null : (
        <button
          aria-label={`Maybe ${course.id}`}
          aria-pressed={isMaybe}
          className="row-maybe"
          onClick={() => onMaybe(course.id)}
          type="button"
        >
          <BookmarkSimpleIcon size={20} weight={isMaybe ? "fill" : "regular"} />
        </button>
      )}
    </span>
  );
}
