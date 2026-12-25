import { nameSpecialisations } from "@/lib/course-page";
import { shortenProgramme } from "@/lib/programme-search";
import type { CatalogueCourse, Programme } from "@/types/course";

/** About what a search result shows before it cuts. */
export const TITLE_ROOM = 60;
export const DESCRIPTION_ROOM = 155;

const SITE = " | LiTHePlan";
/** " - med valbar utgång till …": the part of one name that tells it from no other. */
const FREE_EXIT = / - med .*/;
const LAST_WORD = /[\s,:-]+\S*$/;

const cut = (text: string, room: number) =>
  text.length <= room
    ? text
    : `${text.slice(0, room - 1).replace(LAST_WORD, "")}…`;

/** The first that fits, or the last one cut after a whole word. */
const firstThatFits = (texts: string[], room: number) =>
  texts.find(({ length }) => length <= room) ?? cut(texts.at(-1) ?? "", room);

/** As many of the sentences as there is room for. */
const fill = (start: string, sentences: string[]) =>
  sentences.reduce(
    (text, next) =>
      text.length + 1 + next.length <= DESCRIPTION_ROOM
        ? `${text} ${next}`
        : text,
    start
  );

/** "TSBK07 Computer Graphics (Datorgrafik) | LiTHePlan": the code first, and the Swedish name where there is room. */
export function titleCourse({
  id,
  name,
  nameSv,
}: Pick<CatalogueCourse, "id" | "name" | "nameSv">): string {
  const title = `${id} ${name}`;
  const both = name === nameSv ? title : `${title} (${nameSv})`;
  return firstThatFits([both + SITE, both, title + SITE, title], TITLE_ROOM);
}

export function describeCourse(
  course: Pick<CatalogueCourse, "credits" | "id" | "level" | "name" | "nameSv">,
  /** "autumn 2027 and spring 2028" */
  seasons: string
): string {
  const { credits, id, level, name, nameSv } = course;
  const start = (names: string) =>
    `Unofficial course page: ${id} ${names}, ${credits} hp at LiU.`;
  return fill(
    firstThatFits(
      [start(name === nameSv ? name : `${name} (${nameSv})`), start(name)],
      DESCRIPTION_ROOM
    ),
    [
      `Given in ${seasons}.`,
      `${level === "avancerad nivå" ? "Avancerad nivå" : "Grundnivå"}.`,
      "Timetable blocks, examination and what fits beside it.",
      "Blocks and examination.",
    ]
  );
}

type Named = Pick<Programme, "kind" | "name" | "nameSv">;

/** Engineers know their programme by its Swedish name; the master's programmes are taught in English. */
export function titleProgramme(
  { kind, name, nameSv }: Named,
  /** "7 to 9" */
  terms: string
): string {
  const own =
    kind === "master"
      ? `${shortenProgramme(name)}, master’s`
      : nameSv.replace(FREE_EXIT, "");
  const span = `courses, terms ${terms.replace(" to ", "–")}`;
  return firstThatFits(
    [
      ...(kind === "master" ? [`${name} at LiU: ${span}`] : []),
      `${own} at LiU: ${span}`,
      `${own} at LiU: courses`,
      `${own}: courses`,
      own,
    ],
    TITLE_ROOM
  );
}

/** "5 technical specialisations and 9 master profiles": a student takes one of each, so they aren't 14 of a kind. */
function countKinds(specialisations: Programme["specialisations"]): string {
  if (specialisations.length < 2) {
    return "";
  }
  const kinds = Map.groupBy(
    nameSpecialisations({ specialisations }),
    ({ kind }) => kind ?? "specialisation"
  );
  return `${[...kinds]
    .map(([kind, { length }]) => `${length} ${kind}${length === 1 ? "" : "s"}`)
    .join(" and ")}.`;
}

export function describeProgramme(
  { name, nameSv }: Named,
  {
    courses,
    specialisations,
    terms,
  }: { courses: number; terms: string } & Pick<Programme, "specialisations">
): string {
  const kinds = countKinds(specialisations);
  const start = (names: string) =>
    `Unofficial: all ${courses} courses in ${names} at LiU, terms ${terms}.`;
  const names = [start(`${name} (${nameSv})`), start(name)];
  return fill(
    firstThatFits(
      // The title has the Swedish name already
      kinds ? [...names.map((one) => `${one} ${kinds}`), ...names] : names,
      DESCRIPTION_ROOM
    ),
    ["By period and block.", "What the degree asks for."]
  );
}
