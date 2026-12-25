"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  return (
    <>
      {ids.length > 1 ? (
        <button
          className="text-link needs-script"
          onClick={() => setIsOpen(true)}
          type="button"
        >
          Add a course
        </button>
      ) : (
        <Button className="needs-script" onClick={() => setIsOpen(true)}>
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
