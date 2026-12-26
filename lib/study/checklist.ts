import type { Leaf, Unit } from "@/lib/content/syllabus";
import type { LeafGap } from "./gaps";

// The syllabus checklist: the student rates every subtopic of their board's syllabus red, amber or green ("how well do I know
// this?") and the tool compares those ratings with what their practice shows. Pure functions; the saved record is kept
// through useStudyStore, one record per user per syllabus (see storeName()).
//
// Saved shape, under the name `checklist:<syllabus id>`:
//   { "version": 1, "ratings": { "<subtopic slug>": "red" | "amber" | "green" } }
// A subtopic that is not in `ratings` is "not rated". Nothing else is stored, so moving this to a database is one row
// per (user, syllabus, subtopic) with a rating.

export type Rating = "red" | "amber" | "green";
export type Ratings = Record<string, Rating>;
export type ChecklistRecord = { version: 1; ratings: Ratings };

export const ratingOrder: readonly Rating[] = ["red", "amber", "green"];
/** Each rating has a word and a shape as well as a colour, so the colour is never the only signal. */
export const ratingInfo: Record<Rating, { word: string; label: string; shape: string }> = {
  red: { word: "Red", label: "Not yet", shape: "✕" },
  amber: { word: "Amber", label: "Partly", shape: "◐" },
  green: { word: "Green", label: "Confident", shape: "✓" },
};

export const emptyChecklist: ChecklistRecord = { version: 1, ratings: {} };
export const storeName = (syllabusId: string) => `checklist:${syllabusId}`;

const slugPattern = /^[a-z0-9-]{1,120}$/;
const isRating = (value: unknown): value is Rating => value === "red" || value === "amber" || value === "green";

/** Makes any saved value safe to use: keeps only entries with a plain slug and a real rating. Damaged data becomes an empty record. */
export function cleanChecklist(raw: unknown): ChecklistRecord {
  const ratings = raw && typeof raw === "object" ? (raw as { ratings?: unknown }).ratings : null;
  if (!ratings || typeof ratings !== "object") return emptyChecklist;
  const kept = Object.entries(ratings as Record<string, unknown>).filter(([slug, rating]) => slugPattern.test(slug) && isRating(rating)) as [string, Rating][];
  return { version: 1, ratings: Object.fromEntries(kept) };
}

/** Sets one subtopic's rating, or clears it when `rating` is null. Returns a new record. */
export function setRating(record: ChecklistRecord, slug: string, rating: Rating | null): ChecklistRecord {
  const ratings = { ...record.ratings };
  if (rating === null) delete ratings[slug]; else ratings[slug] = rating;
  return { version: 1, ratings };
}
/** Pressing the rating a subtopic already has clears it, so a mis-press can be undone. */
export const toggleRating = (record: ChecklistRecord, slug: string, rating: Rating) => setRating(record, slug, record.ratings[slug] === rating ? null : rating);

export type Summary = { red: number; amber: number; green: number; unrated: number; total: number };
/** Counts over the subtopics of the syllabus (ratings for subtopics that no longer exist are ignored). */
export function summarise(leaves: readonly Pick<Leaf, "slug">[], record: ChecklistRecord): Summary {
  const summary: Summary = { red: 0, amber: 0, green: 0, unrated: 0, total: leaves.length };
  for (const leaf of leaves) { const rating = record.ratings[leaf.slug]; if (rating) summary[rating]++; else summary.unrated++; }
  return summary;
}

export type Filter = "all" | "attention" | "unrated";
export const filterNames: Record<Filter, string> = { all: "All", attention: "Red and amber", unrated: "Not rated yet" };
export const matchesFilter = (rating: Rating | undefined, filter: Filter) => filter === "all" || (filter === "attention" ? rating === "red" || rating === "amber" : rating === undefined);

/** The units with only the subtopics that pass the filter; units left empty are dropped. */
export function filterUnits(units: readonly Unit[], record: ChecklistRecord, filter: Filter): Unit[] {
  return units.map((unit) => ({ ...unit, leaves: unit.leaves.filter((leaf) => matchesFilter(record.ratings[leaf.slug], filter)) })).filter((unit) => unit.leaves.length);
}

export type Hint = { kind: "overconfident" | "underconfident"; text: string };
/**
 * Compares a self-rating with the student's practice on that subtopic. Only a real disagreement gives a hint:
 *   green while recent answers or the latest topic check are under 60 %   -> "you may be overconfident"
 *   red while recent answers are 70 % or better and nothing is shaky      -> "you may know more than you think"
 * Amber, unrated subtopics and subtopics with too little practice never give a hint.
 */
export function compareWithPractice(rating: Rating | undefined, gap: LeafGap | undefined): Hint | null {
  if (!rating || !gap) return null;
  if (rating === "green" && gap.state === "shaky" && gap.accuracy !== null) {
    const checkLower = gap.check !== undefined && gap.check.last < gap.accuracy;
    const figure = checkLower ? `your last topic check was ${gap.check!.last}%` : `your recent answers here are ${gap.accuracy}% right`;
    return { kind: "overconfident", text: `You rated this green, but ${figure}. Try the topic check to be sure.` };
  }
  if (rating === "red" && gap.state === "secure" && gap.accuracy !== null && gap.accuracy >= 70) {
    return { kind: "underconfident", text: `You rated this red, but your recent answers here are ${gap.accuracy}% right. You may know more than you think.` };
  }
  return null;
}
