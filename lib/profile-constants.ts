export const MASTER_PROGRAM_TERM_SEVEN = 7;
export const MASTER_PROGRAM_TERM_EIGHT = 8;
export const MASTER_PROGRAM_TERM_NINE = 9;
export const MASTER_PROGRAM_TERMS = [
  MASTER_PROGRAM_TERM_SEVEN,
  MASTER_PROGRAM_TERM_EIGHT,
  MASTER_PROGRAM_TERM_NINE,
] as const;
export type MasterProgramTerm = (typeof MASTER_PROGRAM_TERMS)[number];
export const IMMUTABLE_MASTER_PROGRAM_TERMS: readonly MasterProgramTerm[] = [
  MASTER_PROGRAM_TERM_EIGHT,
];

export const MASTER_PROGRAM_TARGET_CREDITS = 90;
export const MASTER_PROGRAM_MIN_ADVANCED_CREDITS = 60;
/** Of the advanced credits, inside one huvudområde. All 15 programmes require it. */
export const MASTER_PROGRAM_MIN_AREA_CREDITS = 30;
export const PROGRAM_FOCUS_TARGET_CREDITS = 30;

export const PROGRESS_CIRCLE_SIZE = 200;
export const PROGRESS_CIRCLE_STROKE_WIDTH = 12;

export const PROFILE_STATS_PIE_CHART_SIZE = 220;
export const PROFILE_SIDEBAR_PIE_CHART_SIZE = 180;
export const PIE_CHART_RADIUS_FACTOR = 0.35;
export const PROFILE_SIDEBAR_COLLAPSED_WIDTH = "3.5rem";
export const PROFILE_SIDEBAR_DESKTOP_WIDTH = "20rem";
export const PROFILE_SIDEBAR_DESKTOP_WIDTH_XL = "24rem";

/**
 * Mapping of examination codes to human-readable descriptions
 * Used for SEO-friendly text generation
 */
export const EXAMINATION_MAPPING: Record<string, string> = {
  TEN: "written examination",
  LAB: "laboratory work",
  PROJ: "project work",
  SEM: "seminars",
  UPG: "assignments",
  MUN: "oral examination",
};
