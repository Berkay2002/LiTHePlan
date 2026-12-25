"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { type MouseEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { compareHref } from "@/lib/compare";
import { useMaybe } from "@/lib/maybe-list";

const FinderSheet = dynamic(
  () => import("@/components/courses/finder-sheet").then((m) => m.FinderSheet),
  { loading: () => null }
);

/** The course search, for one more in the comparison. */
export function AddCourse({
  alike,
  ids,
}: {
  /** The closest in content. */
  alike: string[];
  ids: string[];
}) {
  const maybe = useMaybe();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const open = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    // Safari doesn't by itself, and the sheet gives the focus back to what has it now
    currentTarget.focus();
    setIsOpen(true);
  };
  return (
    <>
      {ids.length > 1 ? (
        <button className="text-link needs-script" onClick={open} type="button">
          Add a course
        </button>
      ) : (
        <Button className="needs-script" onClick={open}>
          {ids.length === 1 ? "Add a course to compare with" : "Add a course"}
        </Button>
      )}
      {isOpen ? (
        <FinderSheet
          hint={[
            { ids: maybe.ids, name: "Maybe" },
            { ids: alike, name: "Close in content" },
          ]}
          leaveOut={ids}
          onClose={() => setIsOpen(false)}
          onPick={(id) => router.push(compareHref([...ids, id]))}
          title="Compare with"
        />
      ) : null}
    </>
  );
}
