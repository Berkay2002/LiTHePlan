import { EXAMPLE, planOf } from "@/components/landing/example";
import { layoutTerm } from "@/components/plan/places";
import {
  SHARE_COLOURS,
  SHARE_SIZE,
  ShareLogo,
  sharePicture,
} from "@/lib/share-picture";

export const alt =
  "Plan your last three terms. Beside the words the courses of term 7, each in its period and block.";
export const contentType = "image/png";
export const size = SHARE_SIZE;

const TERM = 7;
const SEAM = 8;
const PLACE = { height: 125.5, width: 232 };

const at = (period: number, block: number) => ({
  height: PLACE.height,
  left: (period - 1) * (PLACE.width + SEAM),
  position: "absolute" as const,
  top: (block - 1) * (PLACE.height + SEAM),
});

/** The first screen in one picture: the words, and term 7 of the plan on the page. */
export default function Image() {
  const { gaps, pieces } = layoutTerm(planOf(EXAMPLE.plan).terms[TERM], TERM);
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
          justifyContent: "space-between",
        }}
      >
        <ShareLogo />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: "Shoulders",
            fontSize: 140,
            fontWeight: 900,
            lineHeight: 0.87,
          }}
        >
          <span>PLAN YOUR</span>
          <span>LAST THREE</span>
          <span>TERMS.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 30 }}>
          <span>See which courses fit together at LiU.</span>
          <span style={{ color: SHARE_COLOURS.soft }}>Free and unofficial</span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          position: "relative",
          width: PLACE.width * 2 + SEAM,
        }}
      >
        {gaps.map(({ block, period }) => (
          <div
            key={`${period}-${block}`}
            style={{
              ...at(period, block),
              background: SHARE_COLOURS.gap,
              width: PLACE.width,
            }}
          />
        ))}
        {pieces.map(({ block, course, span, startsIn }) => (
          <div
            key={course.id}
            style={{
              ...at(startsIn, block),
              alignItems: "center",
              background: SHARE_COLOURS.ink,
              color: SHARE_COLOURS.onInk,
              display: "flex",
              fontFamily: "Shoulders",
              fontSize: 68,
              fontWeight: 900,
              justifyContent: "center",
              width: PLACE.width * span + SEAM * (span - 1),
            }}
          >
            {course.id}
          </div>
        ))}
      </div>
    </div>
  );
}
