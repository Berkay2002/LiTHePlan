export const MASTER_PROGRAM_TERM_SEVEN = 7;
export const MASTER_PROGRAM_TERM_EIGHT = 8;
export const MASTER_PROGRAM_TERM_NINE = 9;
export const MASTER_PROGRAM_TERMS = [
  MASTER_PROGRAM_TERM_SEVEN,
  MASTER_PROGRAM_TERM_EIGHT,
  MASTER_PROGRAM_TERM_NINE,
] as const;
export type MasterProgramTerm = (typeof MASTER_PROGRAM_TERMS)[number];

export const MASTER_PROGRAM_TARGET_CREDITS = 90;
export const MASTER_PROGRAM_MIN_ADVANCED_CREDITS = 60;
/** Of the advanced credits, inside one huvudområde. All 15 programmes require it. */
export const MASTER_PROGRAM_MIN_AREA_CREDITS = 30;
export const PROGRAM_FOCUS_TARGET_CREDITS = 30;
