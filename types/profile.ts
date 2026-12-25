// types/profile.ts

import {
  MASTER_PROGRAM_TERMS,
  type MasterProgramTerm,
} from "@/lib/profile-constants";
import type { Course } from "./course";

export type StudentProfileTerms = Record<MasterProgramTerm, Course[]>;

export function createEmptyTerms(): StudentProfileTerms {
  const terms: Partial<StudentProfileTerms> = {};
  for (const term of MASTER_PROGRAM_TERMS) {
    terms[term] = [];
  }
  return terms as StudentProfileTerms;
}

/**
 * Student profile interface representing a user's course selection plan
 */
export interface StudentProfile {
  /** Profile creation timestamp */
  created_at: Date;
  /** Unique profile identifier */
  id: string;

  /** Profile metadata and validation info */
  metadata: {
    total_credits: number;
    advanced_credits: number;
    is_valid: boolean;
  };

  /** Profile name (e.g., "My Master's Plan") */
  name: string;

  /** Courses organized by academic term */
  terms: StudentProfileTerms;

  /** Profile last update timestamp */
  updated_at: Date;
}

/**
 * Create a new empty student profile
 */
export function createEmptyProfile(name = "My Master's Plan"): StudentProfile {
  const emptyTerms = createEmptyTerms();

  return {
    id: crypto.randomUUID(),
    name,
    created_at: new Date(),
    updated_at: new Date(),
    terms: emptyTerms,
    metadata: {
      total_credits: 0,
      advanced_credits: 0,
      is_valid: true,
    },
  };
}
