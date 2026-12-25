"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compareHref } from "@/lib/compare";

const FinderSheet = dynamic(
  () => import("@/components/courses/finder-sheet").then((m) => m.FinderSheet),
  { loading: () => null }
);

/** The course search, for one more in the comparison. */
export function AddCourse({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        className="text-link needs-script"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        {ids.length === 1 ? "Add a course to compare with" : "Add a course"}
      </button>
      {isOpen ? (
        <FinderSheet
          onClose={() => setIsOpen(false)}
          onPick={(id) => router.push(compareHref([...ids, id]))}
          title="Compare with"
        />
      ) : null}
    </>
  );
}
