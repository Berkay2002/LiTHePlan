import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { layoutTerm } from "@/components/plan/places";
import { COLOURS } from "@/lib/colours";
import type { MasterProgramTerm } from "@/lib/profile-constants";
import { STUDY_BLOCKS, STUDY_PERIODS } from "@/lib/term-plan-schedule";
import type { Course } from "@/types/course";

/** The pictures that chats show for a shared link: always the light theme, no text under 26 px. */
export const SHARE_SIZE = { height: 630, width: 1200 };

export const SHARE_COLOURS = COLOURS.light;

const MARGIN = 52;

/** 700 and 300 are the slightly wide cut for codes, headings and numbers; 400 is the text. */
const FONTS: { file: string; name?: string; weight: 300 | 400 | 700 | 900 }[] =
  [
    { file: "AnekLatin-SemiExpanded-Bold.ttf", weight: 700 },
    { file: "AnekLatin-Regular.ttf", weight: 400 },
    { file: "AnekLatin-SemiExpanded-Light.ttf", weight: 300 },
    // The letters of the logo, for the start page's own picture
    { file: "BigShouldersDisplay-Black.ttf", name: "Shoulders", weight: 900 },
  ];

export async function sharePicture(children: ReactNode) {
  const fonts = await Promise.all(
    FONTS.map(async ({ file, name = "Anek", weight }) => ({
      data: await readFile(join(process.cwd(), "assets/fonts", file)),
      name,
      weight,
    }))
  );
  return new ImageResponse(
    <div
      style={{
        background: SHARE_COLOURS.ground,
        color: SHARE_COLOURS.ink,
        display: "flex",
        fontFamily: "Anek",
        height: "100%",
        padding: MARGIN,
        position: "relative",
        width: "100%",
      }}
    >
      {children}
    </div>,
    { ...SHARE_SIZE, fonts }
  );
}

const LOGO = (process.env.LOGO ?? "")
  .replaceAll("currentColor", SHARE_COLOURS.ink)
  .replaceAll("var(--clash)", SHARE_COLOURS.clash);
const [, logoWidth, logoHeight] =
  LOGO.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)?.map(Number) ?? [];
const logoScale =
  (Number(LOGO.match(/height="([\d.]+)rem"/)?.[1]) * 29) / logoHeight;

export function ShareLogo() {
  return (
    // biome-ignore lint/performance/noImgElement: drawn into a picture, not on a page
    <img
      alt=""
      height={logoHeight * logoScale}
      src={`data:image/svg+xml,${encodeURIComponent(LOGO)}`}
      style={{ alignSelf: "flex-start" }}
      width={logoWidth * logoScale}
    />
  );
}

const SEAM = 16;
const ROW_SEAM = 7;
const LINE = 4;

/** One term as on the site: two periods wide, four blocks high, each course in its places. */
export function ShareTerm({
  codes = true,
  courses,
  label,
  place,
  term,
  width,
}: {
  /** Whether the pieces carry their course's code. */
  codes?: boolean;
  courses: Course[];
  label: string;
  /** Height of one place in px. */
  place: number;
  term: MasterProgramTerm;
  width: number;
}) {
  const { clashes, pieces, steps } = layoutTerm(courses, term);
  const column = (width - SEAM) / 2;
  const left = (period: number) => (period - 1) * (column + SEAM);
  const top = (block: number) => (block - 1) * (place + ROW_SEAM);

  return (
    <div style={{ display: "flex", flexDirection: "column", width }}>
      <div
        style={{
          fontSize: 32,
          fontWeight: 700,
          lineHeight: 1,
          marginBottom: 12,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: "flex",
          height: place * 4 + ROW_SEAM * 3,
          position: "relative",
          width,
        }}
      >
        {STUDY_PERIODS.flatMap((period) =>
          STUDY_BLOCKS.map((block) => (
            <div
              key={`${period}-${block}`}
              style={{
                background: SHARE_COLOURS.gap,
                borderRadius: 3,
                height: place,
                left: left(period),
                position: "absolute",
                top: top(block),
                width: column,
              }}
            />
          ))
        )}
        {steps.map(({ course, from, to }) => (
          <div
            key={course.id}
            style={{
              background: SHARE_COLOURS.ink,
              height: Math.abs(top(to) - top(from)) + LINE,
              left: column + (SEAM - LINE) / 2,
              position: "absolute",
              top: Math.min(top(from), top(to)) + (place - LINE) / 2,
              width: LINE,
            }}
          />
        ))}
        {steps.flatMap(({ course, from, to }) =>
          [from, to].map((block, index) => (
            <div
              key={`${course.id}-${block}`}
              style={{
                background: SHARE_COLOURS.ink,
                height: LINE,
                left: column + index * (SEAM / 2),
                position: "absolute",
                top: top(block) + (place - LINE) / 2,
                width: SEAM / 2,
              }}
            />
          ))
        )}
        {pieces.map(({ block, course, span, startsIn }) => {
          const isOpen = course.level === "grundnivå";
          return (
            <div
              key={`${course.id}-${startsIn}-${block}`}
              style={{
                alignItems: "center",
                background: isOpen ? SHARE_COLOURS.sheet : SHARE_COLOURS.ink,
                border: `3px solid ${SHARE_COLOURS.ink}`,
                borderRadius: 3,
                color: isOpen ? SHARE_COLOURS.ink : SHARE_COLOURS.onInk,
                display: "flex",
                fontSize: Math.min(32, place * 0.62),
                fontWeight: 700,
                height: place,
                justifyContent: "center",
                left: left(startsIn),
                position: "absolute",
                top: top(block),
                width: span === 2 ? width : column,
              }}
            >
              {codes ? course.id : ""}
            </div>
          );
        })}
        {clashes.flatMap(({ block, courses: rivals, period }) =>
          rivals.map((course, index) => (
            <div
              key={`${course.id}-${period}-${block}`}
              style={{
                alignItems: "center",
                background: SHARE_COLOURS.clash,
                borderRadius: 3,
                color: SHARE_COLOURS.onClash,
                display: "flex",
                fontSize: Math.min(26, (place / rivals.length) * 0.9),
                fontWeight: 700,
                height: (place - 3 * (rivals.length - 1)) / rivals.length,
                justifyContent: "center",
                left: left(period) + (index % 2 ? column * 0.14 : 0),
                lineHeight: 1,
                position: "absolute",
                top: top(block) + index * ((place + 3) / rivals.length),
                width: column * 0.86,
              }}
            >
              {codes ? course.id : ""}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
