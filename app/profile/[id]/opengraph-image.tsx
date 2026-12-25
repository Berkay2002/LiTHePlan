import { joinWords, layoutTerm } from "@/components/plan/places";
import { asProfile, unitOf } from "@/components/shared-plan/words";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import { evaluateProfile } from "@/lib/profile-evaluation";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  ShareTerm,
  sharePicture,
} from "@/lib/share-picture";
import { termNumber } from "@/lib/term-names";
import { createEmptyTerms } from "@/types/profile";
import { openPlan, readAddress } from "./open-plan";

export const alt =
  "A plan for three terms, with its courses in their timetable blocks.";
export const contentType = "image/png";
export const size = SHARE_SIZE;

/** What a chat shows for the link: how much is planned, and which courses stand where. */
export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const plan = await openPlan(readAddress((await params).id));
  const found = typeof plan === "object" ? plan : null;
  const terms = found?.terms ?? createEmptyTerms();
  const { totalCourses, totalCredits } = evaluateProfile(asProfile(terms));
  const isOpen = totalCourses > 0;
  const kind = found?.programme?.kind ?? "civilingenjör";
  const unplaced = MASTER_PROGRAM_TERMS.flatMap((term) =>
    layoutTerm(terms[term], term).unplaced.map(({ course: { id }, periods }) =>
      periods.length === 1 ? `${id} in period ${periods[0]}` : id
    )
  );

  return sharePicture(
    <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ alignItems: "baseline", display: "flex", height: 200 }}>
          <span
            style={{
              fontSize: isOpen ? 230 : 92,
              fontWeight: 700,
              letterSpacing: isOpen ? -8 : -2,
              lineHeight: 0.86,
            }}
          >
            {isOpen ? totalCredits : "A shared plan"}
          </span>
          <span style={{ fontSize: 42, fontWeight: 300, marginLeft: 20 }}>
            {isOpen ? unitOf(totalCredits) : ""}
          </span>
        </div>
        <div
          style={{
            alignItems: "flex-end",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <ShareLogo />
          <span style={{ color: SHARE_COLOURS.soft, fontSize: 28 }}>
            Unofficial, not from the university
          </span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 24,
        }}
      >
        {MASTER_PROGRAM_TERMS.map((term) => (
          <ShareTerm
            courses={terms[term]}
            key={term}
            label={`Term ${termNumber(term, kind)}`}
            place={unplaced.length > 0 ? 46 : 56}
            term={term}
            width={340}
          />
        ))}
      </div>
      {unplaced.length > 0 ? (
        <div style={{ color: SHARE_COLOURS.soft, fontSize: 28, marginTop: 16 }}>
          {`Without a set block: ${joinWords(unplaced.slice(0, 6))}${unplaced.length > 6 ? " and more" : ""}`}
        </div>
      ) : null}
    </div>
  );
}
