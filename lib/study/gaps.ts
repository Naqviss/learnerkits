import { coverage, mastery, type CheckScore, type Progress } from "@/lib/content/progress";
import { leavesOf, type Leaf } from "@/lib/content/syllabus";
import type { Syllabus } from "@/lib/content/types";

// The gap finder. Pure functions: given the student's practice record and a syllabus, say which subtopics (the leaves of
// the syllabus tree) need help most, and why, in plain words. No React and no DOM, so every rule below is unit-tested.
//
// Each subtopic is in exactly one of five states:
//   new       no question answered there yet
//   early     fewer than four recent answers, too few to judge (the same threshold mastery() uses)
//   shaky     recent accuracy below 60 %, or the latest topic check below 60 %
//   slipping  it was solid (60 % or better) but has not been practised for longer than the forgetting rule allows
//   secure    solid and practised recently enough
//
// Accuracy comes from mastery() in lib/content/progress.ts (the last ten answers in the subtopic's lessons) and the share
// of questions solved comes from coverage(), so this screen always agrees with the course screen.
//
// THE FORGETTING RULE. The practice record has no dates of its own, so dates come from lib/study/practiceDates.ts (the day
// each lesson's answer count last grew). A solid subtopic is "slipping" once it has gone unpractised for longer than a
// grace period: 14 days when recent accuracy is 80 % or more, 7 days when it is 60 to 79 %. It is a rule of thumb about
// spaced practice (what you got right needs revisiting before it fades), not a measurement of the student's memory.
// A subtopic whose last practice date is unknown is never called slipping: the rule only ever uses dates that were recorded.

export type GapState = "new" | "early" | "shaky" | "slipping" | "secure";
/** The day (milliseconds since 1970) each concept was last practised. A concept missing from the map has no recorded date. */
export type PracticeDates = Readonly<Record<string, number>>;

export type GapOptions = {
  /** Last-practised dates by concept id (see lib/study/practiceDates.ts). Without them nothing can be slipping. */
  dates?: PracticeDates;
  /** The current time in milliseconds; defaults to Date.now(). Pass a fixed value in tests. */
  now?: number;
  /** Return false to leave a subtopic out, for example one the student cannot open. */
  include?: (leaf: Leaf) => boolean;
};

export type LeafGap = {
  leaf: Leaf;
  slug: string;
  state: GapState;
  /** How much help the subtopic needs, 0 to 100 (higher means more). See the bands in needScore(). */
  score: number;
  attempts: number;
  solved: number;
  /** Questions in the subtopic's lessons. */
  questions: number;
  /** Accuracy over the last ten answers, or null when there are fewer than four. */
  accuracy: number | null;
  check: CheckScore | undefined;
  /** Whole days since the subtopic was last practised, or null when no date was recorded. */
  daysSince: number | null;
  /** Plain-words reason this subtopic has its rank. */
  reason: string;
  /** One line saying what to do next. */
  action: string;
};

/** Days of grace after the last practice before a solid subtopic counts as slipping (the forgetting rule). */
export const graceDays = (accuracy: number) => (accuracy >= 80 ? 14 : 7);
/** Below this a subtopic is shaky (matches mastery(): "Needs work" and "Getting there" are under 60 %). */
export const solidFrom = 60;

const dayMs = 86_400_000;
/** Calendar days between two moments in the reader's own time zone (0 for the same day). Never negative. */
export function daysSince(at: number, now: number): number {
  const start = (time: number) => { const date = new Date(time); return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); };
  return Math.max(0, Math.round((start(now) - start(at)) / dayMs));
}

/** The latest recorded practice day over a set of concepts, or null when none has a date. */
export function lastPractised(conceptIds: readonly string[], dates: PracticeDates | undefined): number | null {
  let latest: number | null = null;
  for (const id of conceptIds) { const at = dates?.[id]; if (typeof at === "number" && (latest === null || at > latest)) latest = at; }
  return latest;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const dayWords = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
const notPractised = (days: number) => (days <= 1 ? (days === 0 ? "practised today" : "practised yesterday") : `not practised for ${days} days`);

/** The key topic check scores are saved under (see StudyTopic). */
export const checkKeyOf = (syllabus: Pick<Syllabus, "id">, leaf: Pick<Leaf, "slug">) => `${syllabus.id}:${leaf.slug}`;

/** The need score. Bands keep the order the student would expect: shaky 70 to 100, slipping 50 to 69, early 48, new 40, secure 0 to 18. */
function needScore(state: GapState, effective: number, overdue: number, coveragePercent: number): number {
  switch (state) {
    case "shaky": return Math.round(100 - (Math.min(effective, solidFrom) / solidFrom) * 30);
    case "slipping": return Math.round(50 + 19 * Math.min(1, overdue / 30));
    case "early": return 48;
    case "new": return 40;
    case "secure": return Math.round((100 - effective) * 0.2 + (100 - coveragePercent) * 0.1);
  }
}

/** Where one subtopic stands, with the reason and the next step. */
export function leafGap(progress: Progress, syllabus: Pick<Syllabus, "id">, leaf: Leaf, options: Pick<GapOptions, "dates" | "now"> = {}): LeafGap {
  const now = options.now ?? Date.now();
  const done = coverage(progress, leaf.concepts), level = mastery(progress, leaf.concepts);
  const check = progress.checks[checkKeyOf(syllabus, leaf)];
  const lastAt = lastPractised(leaf.concepts, options.dates);
  const days = lastAt === null || level.attempts === 0 ? null : daysSince(lastAt, now);
  const facts = `${plural(level.attempts, "attempt")}, ${done.solved} solved`;
  const accuracy = level.percent;
  const withBase = { leaf, slug: leaf.slug, attempts: level.attempts, solved: done.solved, questions: done.total, accuracy, check, daysSince: days };
  const unsolved = done.total - done.solved;

  if (level.attempts === 0) return { ...withBase, state: "new", score: needScore("new", 0, 0, 0), reason: "No questions answered here yet.", action: "Read the lesson, then try the first questions." };
  if (accuracy === null) return { ...withBase, state: "early", score: needScore("early", 0, 0, 0), reason: `${facts}; too few answers to judge yet.`, action: "Answer a few more questions so we can tell how it is going." };

  // A topic check has no hints, so a weak latest check counts against the subtopic even when the practice answers look fine.
  const effective = check ? Math.min(accuracy, check.last) : accuracy;
  const tail = days === null ? "" : `; ${notPractised(days)}`;
  const accuracyText = `recent answers ${accuracy}% right`;
  const checkText = check ? `; last topic check ${check.last}%` : "";

  if (effective < solidFrom) {
    const action = effective < 40 ? "Go back to the lesson and worked examples, then redo the questions you got wrong." : "Do more practice questions here, using the hints, then take the topic check.";
    return { ...withBase, state: "shaky", score: needScore("shaky", effective, 0, 0), reason: `${facts}; ${accuracyText}${checkText}${tail}.`, action };
  }
  const grace = graceDays(effective);
  if (days !== null && days > grace) {
    return { ...withBase, state: "slipping", score: needScore("slipping", effective, days - grace, 0), reason: `${facts}; ${accuracyText}, but not practised for ${days} days${checkText}.`, action: "Take the topic check to bring it back." };
  }
  const action = unsolved > 0 ? `Try the ${plural(unsolved, "question")} you have not solved yet.` : "Nothing needed now. Look at it again before your exam.";
  return { ...withBase, state: "secure", score: needScore("secure", effective, 0, done.percent), reason: `${facts}; ${accuracyText}${checkText}${tail}.`, action };
}

/** Every subtopic that has practice questions, with the one that needs most help first. Ties keep syllabus order. */
export function rankGaps(progress: Progress, syllabus: Syllabus, options: GapOptions = {}): LeafGap[] {
  const now = options.now ?? Date.now();
  return leavesOf(syllabus)
    .filter((leaf) => (options.include ? options.include(leaf) : true))
    .map((leaf) => leafGap(progress, syllabus, leaf, { dates: options.dates, now }))
    // A subtopic with no practice questions yet cannot be practised, so it is not a gap the student can close.
    .filter((gap) => gap.questions > 0)
    .sort((a, b) => b.score - a.score || a.leaf.index - b.leaf.index);
}

/** Answers recorded across the syllabus. The gap finder and the readiness estimate use it to say when there is too little to go on. */
export function totalAttempts(progress: Progress, syllabus: Syllabus): number {
  const ids = new Set(leavesOf(syllabus).flatMap((leaf) => leaf.concepts));
  let sum = 0;
  for (const id of ids) sum += progress.concepts[id]?.attempts ?? 0;
  return sum;
}

/**
 * The `count` subtopics that need the most help, highest need first, each with its need score (0 to 100). Subtopics that are
 * secure are left out, so the list can be shorter than `count`. Subtopics with no practice questions are left out too.
 * The "today" plan uses this; pass `dates` from usePracticeDates() to let the forgetting rule apply.
 */
export function weakestLeaves(progress: Progress, syllabus: Syllabus, count: number, options: GapOptions = {}): { slug: string; score: number; state: GapState }[] {
  return rankGaps(progress, syllabus, options)
    .filter((gap) => gap.state !== "secure")
    .slice(0, Math.max(0, Math.floor(count)))
    .map((gap) => ({ slug: gap.slug, score: gap.score, state: gap.state }));
}
