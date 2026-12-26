"use client";
import { usePremium } from "@/lib/billing/premium";
import { activeRows, passSubjectsOf, type StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import { useStudyEntitlements } from "./entitlements";

// What a signed-in student can use in Exam Prep. There are three study modes, matching the three
// prototype screens:
//   free    — no purchase: the first two subtopics of every course plus the free study tools
//   buyer   — a board subject pass: every subtopic and every study tool
//   package — a no-board package (ready-made or built by the student): only the topics they chose,
//             without the board-specific tools (paper practice, confidence list, exam timetable)
//
// A student's mode comes from what they have bought (lib/study/entitlements.ts reads it; the Paddle webhook writes it):
//   - an active subject pass for the subject they are studying, or LearnerKits Premium, makes them a "buyer" there
//   - a package opens only the topics it names (lib/billing/study-entitlement.ts packageCoverage), in "package" mode
//   - anything else is "free"
// Until billing is switched on (premiumEnabled) nobody has bought anything, so every student is "free", except a subscriber to the
// existing LearnerKits Premium plan, who is a buyer. entitlementMode() below is the single place that decides it.

export type StudyMode = "free" | "buyer" | "package";

export type Feature =
  | "fullCourse"      // every subtopic, not only the two free samples
  | "commandWords" | "gapFinder" | "notes" | "focusTimer" | "lowData"
  | "checklist"       // red/amber/green confidence list against the board syllabus
  | "timetable"       // the student's exam dates and countdown
  | "paperPractice"   // timed practice in the style of each paper
  | "graphSkills"
  | "readiness"       // the exam readiness estimate
  | "askTeacher";

const freeFeatures: Feature[] = ["commandWords", "gapFinder", "notes", "focusTimer", "lowData", "checklist", "timetable"];
const allFeatures: Feature[] = [...freeFeatures, "fullCourse", "paperPractice", "graphSkills", "readiness", "askTeacher"];
/** No board means no board papers, board checklist or board exam dates. */
const packageFeatures: Feature[] = allFeatures.filter((feature) => feature !== "paperPractice" && feature !== "checklist" && feature !== "timetable");

export const featuresByMode: Record<StudyMode, readonly Feature[]> = { free: freeFeatures, buyer: allFeatures, package: packageFeatures };

export const modeCan = (mode: StudyMode, feature: Feature) => featuresByMode[mode].includes(feature);

/**
 * The mode a student's purchases give them for one subject. Premium opens every subject; a subject pass opens its own subject only,
 * so a Chemistry pass never unlocks Physics. Packages are not decided here: they open topics, not a whole course.
 */
export function entitlementMode(premium: "unknown" | "free" | "premium", owned?: { rows: readonly StudyEntitlementRow[]; subject?: string; now?: Date }): StudyMode {
  if (premium === "premium") return "buyer";
  if (owned?.subject && passSubjectsOf(owned.rows, owned.now).has(owned.subject)) return "buyer";
  return "free";
}

/**
 * While developing, `?as=free|buyer|package` previews each screen without buying anything. The branch is
 * compiled out of the production build (NODE_ENV is replaced at build time), so it can never unlock content for a real visitor.
 */
export function previewMode(search: string): StudyMode | null {
  if (process.env.NODE_ENV === "production") return null;
  const value = new URLSearchParams(search).get("as");
  return value === "free" || value === "buyer" || value === "package" ? value : null;
}

export type StudyAccess = {
  /** "loading" while the account and purchases are still being read; nothing paid should render yet. */
  status: "loading" | "ready";
  mode: StudyMode;
  can: (feature: Feature) => boolean;
  /** True only in development when the mode comes from ?as=. */
  preview: boolean;
  /** Why the student is a buyer: through LearnerKits Premium or through a subject pass for this subject. Null for a free student. */
  via: "premium" | "pass" | null;
  /** The subject pass behind "pass", for showing when it ends. */
  pass: StudyEntitlementRow | null;
};

/** What this student may use in `subject` (a subject id such as "chemistry"). Without a subject only Premium counts. */
export function useStudyAccess(subject?: string): StudyAccess {
  const premium = usePremium();
  const entitlements = useStudyEntitlements();
  const override = typeof window === "undefined" ? null : previewMode(window.location.search);
  const mode = override ?? entitlementMode(premium, { rows: entitlements.rows, subject });
  const status = override ? "ready" : premium === "unknown" || entitlements.status === "loading" ? "loading" : "ready";
  const pass = subject ? activeRows(entitlements.rows).find((row) => row.kind === "pass" && row.subject === subject) ?? null : null;
  const via = override ? null : premium === "premium" ? "premium" : pass ? "pass" : null;
  return { status, mode, can: (feature) => modeCan(mode, feature), preview: Boolean(override), via, pass };
}
