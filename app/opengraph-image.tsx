import { getCourse } from "@/lib/catalogue";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  ShareTerm,
  sharePicture,
} from "@/lib/share-picture";

export const alt =
  "LiTHePlan: choose your courses for terms 7, 8 and 9. Three terms with courses in their timetable blocks.";
export const contentType = "image/png";
export const size = SHARE_SIZE;

/** A real plan: every code is given in that term, and nothing clashes. */
const SAMPLE = {
  7: ["TDDE01", "TDDD04", "TDDE45"],
  8: ["TAOP88", "TDDD20", "TSBK07"],
  9: ["TDDE15"],
} as const;

export default function Image() {
  return sharePicture(
    <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
      <ShareLogo />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 78,
          letterSpacing: -1,
          lineHeight: 0.98,
          marginTop: 26,
        }}
      >
        <span style={{ fontWeight: 700 }}>Choose your courses</span>
        <span style={{ fontWeight: 300 }}>for terms 7, 8 and 9</span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 28,
        }}
      >
        {([7, 8, 9] as const).map((term) => (
          <ShareTerm
            courses={SAMPLE[term].flatMap((id) => getCourse(id) ?? [])}
            key={term}
            label={`Term ${term}`}
            place={41}
            term={term}
            width={340}
          />
        ))}
      </div>
      <div style={{ color: SHARE_COLOURS.soft, fontSize: 30, marginTop: 18 }}>
        Unofficial course planner for engineering students in Linköping
      </div>
    </div>
  );
}
