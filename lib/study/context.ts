import type { Course } from "@/lib/exam-prep/catalog";
import type { Syllabus } from "@/lib/content/types";
import type { Feature, StudyMode } from "./access";

/**
 * What every whole-course study screen receives (skills, notes, plan, papers, buy). The study view builds it once from the
 * address, the signed-in account and useStudyAccess(), so a screen never reads the address or the purchase itself.
 */
export type StudyContext = {
  /** The board, level and subject the student is studying. */
  course: Course;
  /** The syllabus tree for that course (content/<subject>/syllabi). */
  syllabus: Syllabus;
  /** The signed-in user, or null. Pass it to useStudyStore / useProgress so everything is stored per user. */
  userId: string | null;
  mode: StudyMode;
  can: (feature: Feature) => boolean;
};
