import type { Course, ExamModule } from "@/types/course";

type Kind = Course["examination"][number];

const BY_CODE: Record<string, Kind> = {
  BAS: "SEM", // tutorial groups
  DAK: "TEN", // computer test
  DAT: "TEN", // computer exam
  DIK: "TEN", // digital test
  DIT: "TEN", // digital exam
  HEM: "UPG", // home assignment
  KTR: "TEN", // written test
  LAB: "LAB",
  MOM: "SEM", // active participation
  MUN: "MUN",
  PRA: "PROJ",
  PRO: "PROJ",
  SEM: "SEM",
  TEN: "TEN",
};
const VOLUNTARY = /^(?:voluntary|optional|frivillig)/i;

/** An assignment (UPG) can be anything, so its name decides. */
const byName = (name: string): Kind => {
  // Only what the university itself calls a written exam: an "at-home examination" stays an assignment
  if (/\bwritten exam/i.test(name)) {
    return "TEN";
  }
  if (/\boral exam/i.test(name)) {
    return "MUN";
  }
  if (/seminar/i.test(name)) {
    return "SEM";
  }
  if (/project/i.test(name)) {
    return "PROJ";
  }
  return /\blab/i.test(name) ? "LAB" : "UPG";
};

/**
 * The six kinds the list and its filters know. Voluntary modules are left out; `modules` holds everything.
 */
export function toExamination(modules: ExamModule[]): Kind[] {
  const kinds = modules
    .filter((module) => !VOLUNTARY.test(module.name))
    .flatMap(({ code, name }) => {
      const letters = code.slice(0, 3);
      if (letters === "UPG") {
        return byName(name);
      }
      if (!BY_CODE[letters]) {
        throw new Error(`Unknown kind of examination ${code}: ${name}`);
      }
      return BY_CODE[letters];
    });
  return [...new Set(kinds)].sort();
}
