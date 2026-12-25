import { notFound } from "next/navigation";
import { capitalise } from "@/components/plan/places";
import { catalogue, getCourse } from "@/lib/catalogue";
import { idsAfter } from "@/lib/course-after";
import { courseDetails } from "@/lib/course-details";
import { listWays, timesInWords } from "@/lib/course-page";
import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import { offeringsFor } from "@/lib/programme-offerings";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  ShareTerm,
  sharePicture,
} from "@/lib/share-picture";
import { termNumber } from "@/lib/term-names";

export const alt =
  "The course’s code and name, with the periods and timetable blocks it takes.";
export const contentType = "image/png";
export const size = SHARE_SIZE;
/** Drawn when a link is first shared, then kept. */
export const dynamic = "force-static";

const mastersCodes = new Set(
  catalogue.programmes
    .filter(({ kind }) => kind === "master")
    .map(({ code }) => code)
);

/** Room for one, two or three terms above each other. */
const FIGURES = {
  1: { place: 78, width: 500 },
  2: { place: 36, width: 350 },
  3: { place: 25, width: 270 },
} as const;

const nameSize = (name: string, wide: boolean) => {
  if (name.length <= 24) {
    return wide ? 84 : 68;
  }
  if (name.length > 70) {
    return 42;
  }
  return name.length <= 48 ? 58 : 48;
};

export default async function Image({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const course = getCourse((await params).courseId.toUpperCase());
  if (!course) {
    notFound();
  }
  const isForMasters = course.inProgrammes.every(({ code }) =>
    mastersCodes.has(code)
  );
  // A code no programme has asks for every programme of that kind.
  const offerings = offeringsFor(course, isForMasters ? "6M" : "6C");
  const terms = MASTER_PROGRAM_TERMS.filter((term) =>
    offerings.some((offering) => offering.term === term)
  );
  const later = idsAfter(course.id, courseDetails(course.id)).length;
  const hasNoBlock = offerings.every(({ periods }) =>
    Object.values(periods).every((blocks) => blocks.length === 0)
  );
  const label = (term: MasterProgramTerm) =>
    `Term ${termNumber(term, isForMasters ? "master" : "civilingenjör")}`;
  // Given twice in a term, both times are drawn and the words say that it is one of them
  const waysIn = (term: MasterProgramTerm) =>
    listWays({ ...course, offerings }).filter((way) => way.term === term);
  const isTwice =
    terms.length > 1 && terms.some((term) => waysIn(term).length > 1);
  const { place, width } =
    FIGURES[
      isTwice ? 2 : (Math.min(Math.max(terms.length, 1), 3) as 1 | 2 | 3)
    ];

  return sharePicture(
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: SHARE_SIZE.width - 104 - width - 48,
        }}
      >
        <ShareLogo />
        <div
          style={{
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1,
            marginTop: 56,
          }}
        >
          {course.id}
        </div>
        <div
          style={{
            fontSize: nameSize(course.name, terms.length > 1),
            fontWeight: 300,
            letterSpacing: -0.5,
            lineHeight: 1.04,
            marginTop: 14,
            textWrap: "balance",
          }}
        >
          {course.name}
        </div>
        <div
          style={{ color: SHARE_COLOURS.soft, fontSize: 36, marginTop: "auto" }}
        >
          {`${course.credits} hp, ${course.level}`}
        </div>
        {later > 0 ? (
          <div style={{ fontSize: 36, fontWeight: 700, marginTop: 4 }}>
            {later === 1
              ? "One course builds on it"
              : `${later} courses build on it`}
          </div>
        ) : null}
        <div style={{ color: SHARE_COLOURS.soft, fontSize: 28, marginTop: 8 }}>
          Unofficial, not from the university
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width,
        }}
      >
        {terms.map((term) => (
          <div key={term} style={{ display: "flex", flexDirection: "column" }}>
            <ShareTerm
              codes={false}
              courses={waysIn(term).map((way) => way.course)}
              label={
                terms.length > 1 && waysIn(term).length > 1
                  ? `${label(term)}, either time`
                  : label(term)
              }
              place={terms.length > 2 ? FIGURES[3].place : place}
              term={term}
              width={width}
            />
            {terms.length === 1 || hasNoBlock ? (
              <div
                style={{
                  color: SHARE_COLOURS.soft,
                  fontSize: 30,
                  lineHeight: 1.2,
                  marginTop: 14,
                  textWrap: "balance",
                }}
              >
                {capitalise(
                  timesInWords({ ...course, offerings }, term, (other) =>
                    label(other).toLowerCase()
                  )
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
