"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { useCourses } from "@/components/plan/plan-provider";
import { Sheet } from "@/components/ui/sheet";
import { EMPTY_QUERY, findCourses } from "@/lib/course-query";
import { CourseList } from "./course-list";
import "./courses.css";

const MOST = 30;

/** The course search on a page that isn't the list: the same search and rows, and a press opens the course's page. */
export function FinderSheet({
  onClose,
  onPick,
  title = "Find a course",
}: {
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
    if (!(courses && plan)) {
      return [];
    }
    if (!sought) {
      return Object.values(plan.terms)
        .flat()
        .flatMap(({ id }) => courses.get(id) ?? []);
    }
    const all = [...courses.values()];
    const own = findCourses(all, { ...EMPTY_QUERY, programme, text: sought });
    const rest = findCourses(all, { ...EMPTY_QUERY, text: sought });
    return [...new Set([...own, ...rest])].slice(0, MOST);
  }, [courses, plan, programme, sought]);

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
        {found.length > 0 && !sought ? <p>In your plan</p> : null}
        {found.length > 0 ? (
          <CourseList
            courses={found}
            onOpen={open}
            programme={undefined}
            specialisation={null}
            term={null}
          />
        ) : null}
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
