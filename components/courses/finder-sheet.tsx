"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { Fragment, useDeferredValue, useMemo, useState } from "react";
import { useCourses } from "@/components/plan/plan-provider";
import { Sheet } from "@/components/ui/sheet";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { CourseList } from "./course-list";
import "./courses.css";

const MOST = 30;
const NONE: never[] = [];

/** The course search on a page that isn't the list: the same search and rows, and a press opens the course's page. */
export function FinderSheet({
  hint = NONE,
  leaveOut = NONE,
  onClose,
  onPick,
  title = "Find a course",
}: {
  /** Courses to show before anything is typed, above those in the plan. */
  hint?: { ids: string[]; name: string }[];
  /** Courses that can't be picked. */
  leaveOut?: string[];
  onClose: () => void;
  /** What a press does instead, on the page that compares courses. */
  onPick?: (id: string) => void;
  title?: string;
}) {
  const { courses, plan, programme } = useCourses();
  const router = useRouter();
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const sought = useDeferredValue(text.trim());

  const found = useMemo(() => {
    if (!(courses && sought)) {
      return [];
    }
    const all = [...courses.values()];
    const own = findCourses(all, { ...EMPTY_QUERY, programme, text: sought });
    const rest = findCourses(all, { ...EMPTY_QUERY, text: sought });
    return [...new Set([...own, ...rest])]
      .filter(({ id }) => !leaveOut.includes(id))
      .slice(0, MOST);
  }, [courses, leaveOut, programme, sought]);

  const planned = Object.values(plan?.terms ?? {}).flat();
  const shown = new Set(leaveOut);
  const groups = sought
    ? [{ courses: found, name: "" }]
    : [...hint, { ids: planned.map(({ id }) => id), name: "In your plan" }].map(
        ({ ids, name }) => ({
          courses: ids.flatMap((id) => {
            const course = shown.has(id) ? undefined : courses?.get(id);
            shown.add(id);
            return course ?? [];
          }),
          name,
        })
      );

  const close = () => {
    setIsOpen(false);
    setTimeout(onClose, 350);
  };
  const open = ({ id }: { id: string }) => {
    if (onPick) {
      onPick(id);
    } else {
      router.push(`/course/${id}`);
    }
    close();
  };

  return (
    <Sheet onClose={close} open={isOpen} title={title}>
      <div className="finder">
        <label className="search-field">
          <MagnifyingGlassIcon aria-hidden="true" size={20} weight="bold" />
          <input
            aria-label="Search courses"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="go"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && found[0]) {
                open(found[0]);
              }
            }}
            placeholder="Code, name or subject"
            ref={focusField}
            spellCheck={false}
            type="search"
            value={text}
          />
        </label>
        {groups.map(({ courses: here, name }) =>
          here.length > 0 ? (
            <Fragment key={name}>
              {name ? <p>{name}</p> : null}
              <CourseList
                courses={here}
                onOpen={open}
                programme={undefined}
                specialisation={null}
                term={null}
              />
            </Fragment>
          ) : null
        )}
        <p aria-live="polite" className={found.length > 0 ? "sr-only" : ""}>
          {sought && courses ? describeFound(found.length, sought) : null}
        </p>
      </div>
    </Sheet>
  );
}

/** As soon as the field is there: the sheet leaves the focus alone when it is already inside. */
const focusField = (field: HTMLInputElement | null) => field?.focus();

const describeFound = (count: number, text: string) =>
  count === 0 ? `No course matches “${text}”.` : `${count} courses`;
