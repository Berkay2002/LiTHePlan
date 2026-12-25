import { notFound } from "next/navigation";
import { describeVerdict, forStudent } from "@/components/compare/words";
import { joinWords } from "@/components/plan/places";
import { listedById } from "@/lib/catalogue";
import { drawTerms, readCompared } from "@/lib/compare";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  ShareTerm,
  sharePicture,
} from "@/lib/share-picture";

export const alt =
  "The compared courses, whether they can be taken together, and the periods and timetable blocks they take.";
export const contentType = "image/png";
export const size = SHARE_SIZE;

/** Room for one, two or three terms above each other. */
const PLACES = { 1: 78, 2: 40, 3: 25 } as const;
const BOARD = 460;

export default async function Image({
  params,
}: {
  params: Promise<{ codes: string }>;
}) {
  const { codes } = readCompared(decodeURIComponent((await params).codes));
  const student = forStudent(
    codes.flatMap((code) => listedById.get(code) ?? []),
    null
  );
  const { courses, nameTerm } = student;
  if (courses.length === 0) {
    notFound();
  }
  const { how, title } = describeVerdict(student);
  // Only what the words say: where they fit, the clash of another choice stays on the page
  const terms = drawTerms(courses).answer;
  const isPair = courses.length <= 2;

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
          width: SHARE_SIZE.width - 104 - BOARD - 48,
        }}
      >
        <ShareLogo />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: isPair ? 18 : 6,
            marginTop: isPair ? 40 : 20,
          }}
        >
          {courses.map(({ id, name }) => (
            <div key={id} style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: isPair ? 60 : 40,
                  fontWeight: 700,
                  lineHeight: 1,
                }}
              >
                {id}
              </div>
              <div
                style={{
                  display: "block",
                  fontSize: isPair ? 32 : 26,
                  fontWeight: 300,
                  lineClamp: isPair ? 2 : 1,
                  lineHeight: 1.1,
                }}
              >
                {name}
              </div>
            </div>
          ))}
        </div>
        {courses.length > 1 ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.15,
              marginTop: "auto",
            }}
          >
            <div style={{ fontSize: 40, fontWeight: 700 }}>{title}</div>
            <div
              style={{
                display: "block",
                fontSize: isPair ? 28 : 26,
                fontWeight: 300,
                lineClamp: 2,
              }}
            >
              {how.replaceAll(/term (?=\d)/g, "term\u00a0")}
            </div>
          </div>
        ) : null}
        <div
          style={{
            color: SHARE_COLOURS.soft,
            fontSize: 26,
            marginTop: courses.length > 1 ? 12 : "auto",
          }}
        >
          Unofficial, not from the university
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: BOARD,
        }}
      >
        {terms.map(({ courses: here, terms: [term, ...same] }) => (
          <ShareTerm
            courses={here}
            key={term}
            label={`Term ${joinWords([term, ...same].map(nameTerm), "or")}`}
            place={PLACES[terms.length as 1 | 2 | 3]}
            term={term}
            width={BOARD}
          />
        ))}
      </div>
    </div>
  );
}
