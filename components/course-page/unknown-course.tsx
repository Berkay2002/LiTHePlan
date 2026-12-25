"use client";

import { LostWords } from "@/components/states/lost-words";
import { useCode } from "./gone-switch";

const COURSE_CODE = /^[A-ZÅÄÖ]{3,5}\d{2,3}$/;

/** What to say about an address that is a course's, when no course has that code. */
export function UnknownCourse() {
  const code = useCode();
  if (!COURSE_CODE.test(code)) {
    return <LostWords />;
  }
  return (
    <>
      <h1>No course here has the code {code}</h1>
      <p>
        It may be mistyped, or a course outside terms 7, 8 and 9, which this
        site doesn’t have.
      </p>
    </>
  );
}
