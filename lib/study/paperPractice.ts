import { shuffle } from "@/lib/content/check";
import { unitsOf, type Leaf } from "@/lib/content/syllabus";
import type { Concept, Question, Syllabus } from "@/lib/content/types";

// Paper practice: a timed set of questions in the style of an exam paper, drawn from the lessons the student can reach.
// Pure functions only (no React, no DOM, no storage), so every rule below is unit-tested.
//
// What a "paper" is here: LearnerKits' own practice, never an official paper. Its sizes (20, 40 or 60 marks) and its guide
// time (about one minute a mark) are LearnerKits' choices; nothing here states a mark total or duration of any exam board.
//
// The draw is deterministic: the same seed, the same choices and the same lesson files always give the same questions in
// the same order, so a paper can be sat again. The sitting itself keeps the question list it was given, so a saved paper
// still resumes if the lessons change later.

export type QuestionStyle = "mcq" | "structured" | "practical";
export type PaperKind = QuestionStyle | "mixed";

export const paperKinds: { id: PaperKind; label: string; detail: string }[] = [
  { id: "mcq", label: "Multiple choice", detail: "One mark each. Choose the best of four answers." },
  { id: "structured", label: "Structured written", detail: "Calculations and written answers, marked against the mark scheme." },
  { id: "practical", label: "Practical skills", detail: "Methods, apparatus, results and evaluation." },
  { id: "mixed", label: "Mixed", detail: "A bit of each, easiest first within each part." },
];

/** The sizes offered, in marks. LearnerKits' own sizes, not any board's. */
export const paperSizes = [20, 40, 60] as const;

export type Timing = { mode: "guide" } | { mode: "custom"; minutes: number } | { mode: "untimed" };

export type PaperSetup = {
  kind: PaperKind;
  /** Unit slugs to draw from; an empty list means the whole syllabus. */
  units: string[];
  /** The marks asked for. The paper holds this many marks or slightly fewer. */
  marks: number;
  timing: Timing;
  /** Makes the draw repeatable. */
  seed: number;
  /** False when the student chose Core only on a tiered course: Supplement questions are left out. */
  supplement: boolean;
};

export const maxMinutes = 300;
/** About one minute per mark: a guide, not an exam rule. */
export const guideMinutes = (marks: number) => Math.min(maxMinutes, Math.max(1, Math.round(marks)));
export const clampMinutes = (minutes: number) => (Number.isFinite(minutes) ? Math.min(maxMinutes, Math.max(1, Math.round(minutes))) : 1);
/** The minutes a paper of this many marks runs for, or null when untimed. */
export function resolveMinutes(timing: Timing, marks: number): number | null {
  if (timing.mode === "untimed") return null;
  return timing.mode === "custom" ? clampMinutes(timing.minutes) : guideMinutes(marks);
}

// ---------- random numbers ----------

/** A small seeded random number generator (mulberry32): same seed, same sequence. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const stream = (seed: number, salt: number) => seededRandom((seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

// ---------- choosing which lessons to load ----------

export type ConceptSlot = { conceptId: string; unit: string; leaf: string };
export type PoolQuestion = { slot: ConceptSlot; question: Question };

/**
 * The order lessons are loaded in. Units are shuffled (by the seed), each unit's lessons are shuffled, and the list is dealt round
 * by round, one lesson per unit, so loading the first few lessons already touches as many units as possible. A lesson that sits
 * in two units belongs to the first. Only subtopics `reachable` returns true for are used.
 */
export function conceptPlan(syllabus: Syllabus, unitSlugs: readonly string[], seed: number, reachable: (leaf: Leaf) => boolean = () => true): ConceptSlot[] {
  const random = stream(seed, 1);
  const claimed = new Set<string>();
  const queues: ConceptSlot[][] = [];
  for (const unit of unitsOf(syllabus)) {
    if (unitSlugs.length && !unitSlugs.includes(unit.slug)) continue;
    const slots: ConceptSlot[] = [];
    for (const leaf of unit.leaves) {
      if (!reachable(leaf)) continue;
      for (const conceptId of leaf.concepts) {
        if (claimed.has(conceptId)) continue;
        claimed.add(conceptId);
        slots.push({ conceptId, unit: unit.slug, leaf: leaf.slug });
      }
    }
    if (slots.length) queues.push(slots);
  }
  const dealt = shuffle(queues, random).map((queue) => shuffle(queue, random));
  const plan: ConceptSlot[] = [];
  for (let round = 0; dealt.some((queue) => queue.length > round); round++) for (const queue of dealt) if (queue[round]) plan.push(queue[round]);
  return plan;
}

// ---------- building the paper ----------

export const styleOf = (question: Question): QuestionStyle => question.paper ?? (question.type === "mcq" ? "mcq" : "structured");
const styleOrder: QuestionStyle[] = ["mcq", "structured", "practical"];
/** How a mixed paper shares its marks between the styles, before leaving out any style with no questions. */
const mixShare: Record<QuestionStyle, number> = { mcq: 0.3, structured: 0.5, practical: 0.2 };

/** One question in a paper, as saved with the sitting. */
export type PaperQuestion = { concept: string; id: string; unit: string; leaf: string; marks: number };
export type BuiltPaper = { questions: PaperQuestion[]; marks: number };

type Draw = Pick<PaperSetup, "kind" | "marks" | "seed" | "supplement">;

/** Which totals (0 up to `max`) can be made exactly from questions with these mark values, each question used once. */
function makeableTotals(counts: ReadonlyMap<number, number>, max: number): boolean[] {
  const can = new Array<boolean>(max + 1).fill(false);
  can[0] = true;
  for (const [value, count] of counts) for (let n = 0; n < count; n++) for (let sum = max; sum >= value; sum--) if (can[sum - value]) can[sum] = true;
  return can;
}
const countMarks = (items: readonly PoolQuestion[]) => {
  const counts = new Map<number, number>();
  for (const { question } of items) counts.set(question.marks, (counts.get(question.marks) ?? 0) + 1);
  return counts;
};

/**
 * Draws a paper from the questions in `pool`: no repeats; Supplement questions only when `supplement` is true; only the chosen
 * style (a mixed paper shares marks between styles); marks spread evenly over the units, and within a unit over its lessons.
 * The paper never goes over the marks asked for. It holds exactly that many marks whenever some set of the available questions adds
 * up to it, and otherwise the nearest total below (for example 39 when every question is worth 2 or 3 marks and 40 is out of reach
 * of the few left). Questions run in paper order: multiple choice, then structured, then practical, easier first.
 */
export function buildPaper(pool: readonly PoolQuestion[], setup: Draw): BuiltPaper {
  const random = stream(setup.seed, 2);
  const eligible = pool.filter(({ question }) => Number.isInteger(question.marks) && question.marks >= 1 && (setup.supplement || question.tier !== "supplement") && (setup.kind === "mixed" || styleOf(question) === setup.kind));
  const unitOrder = [...new Set(eligible.map(({ slot }) => slot.unit))];
  const left = shuffle(eligible, random);
  const present = styleOrder.filter((style) => left.some(({ question }) => styleOf(question) === style));
  const weightSum = present.reduce((sum, style) => sum + mixShare[style], 0);
  const share = (style: QuestionStyle) => (setup.kind === "mixed" ? mixShare[style] / weightSum : style === setup.kind ? 1 : 0);

  const unitMarks = new Map<string, number>(), conceptCount = new Map<string, number>();
  const styleMarks: Record<QuestionStyle, number> = { mcq: 0, structured: 0, practical: 0 };
  const picked: PoolQuestion[] = [];
  let total = 0;
  // The most marks, up to the size asked for, that the available questions can make exactly. Every pick keeps that total in reach.
  const target = makeableTotals(countMarks(left), setup.marks).lastIndexOf(true);
  while (total < target) {
    const room = target - total;
    const counts = countMarks(left);
    const usable = new Set<number>();
    for (const [value, count] of counts) {
      if (value > room) continue;
      counts.set(value, count - 1);
      if (makeableTotals(counts, room - value)[room - value]) usable.add(value);
      counts.set(value, count);
    }
    const fits = left.filter(({ question }) => usable.has(question.marks));
    if (!fits.length) break;
    // The style furthest behind its share, then the unit with the fewest marks so far, then the lesson used least.
    const style = present.filter((item) => fits.some(({ question }) => styleOf(question) === item)).reduce((best, item) => (share(item) * setup.marks - styleMarks[item] > share(best) * setup.marks - styleMarks[best] ? item : best));
    const ofStyle = fits.filter(({ question }) => styleOf(question) === style);
    const unit = [...new Set(ofStyle.map(({ slot }) => slot.unit))].reduce((best, item) => {
      const a = unitMarks.get(item) ?? 0, b = unitMarks.get(best) ?? 0;
      return a < b || (a === b && unitOrder.indexOf(item) < unitOrder.indexOf(best)) ? item : best;
    });
    const inUnit = ofStyle.filter(({ slot }) => slot.unit === unit);
    const fewest = Math.min(...inUnit.map(({ slot }) => conceptCount.get(slot.conceptId) ?? 0));
    const choice = inUnit.find(({ slot }) => (conceptCount.get(slot.conceptId) ?? 0) === fewest)!;
    left.splice(left.indexOf(choice), 1);
    picked.push(choice);
    total += choice.question.marks;
    unitMarks.set(unit, (unitMarks.get(unit) ?? 0) + choice.question.marks);
    conceptCount.set(choice.slot.conceptId, (conceptCount.get(choice.slot.conceptId) ?? 0) + 1);
    styleMarks[style] += choice.question.marks;
  }
  picked.sort((a, b) => styleOrder.indexOf(styleOf(a.question)) - styleOrder.indexOf(styleOf(b.question)) || a.question.difficulty - b.question.difficulty);
  return {
    marks: total,
    questions: picked.map(({ slot, question }) => ({ concept: slot.conceptId, id: question.id, unit: slot.unit, leaf: slot.leaf, marks: question.marks })),
  };
}

export type Assembled = BuiltPaper & {
  /** Lessons downloaded to build it. */
  loaded: number;
  /** True when every lesson in the chosen units was looked at; false when the search stopped early. */
  searchedAll: boolean;
};

const firstBatch = (marks: number) => Math.min(12, Math.max(4, Math.ceil(marks / 5)));
const growBy = 4;
const mostLessons = 28;
/** A paper this close to the size asked for is accepted without downloading more lessons. */
export const goodEnough = (marks: number) => marks - Math.max(2, Math.round(marks * 0.1));

/**
 * Loads only the lessons needed (a few at first, more only while the paper falls short) and builds the paper. `load` fetches one
 * lesson; the screen passes loadConcept(), which keeps what it has fetched, so the same lesson is never downloaded twice.
 */
export async function assemblePaper({ syllabus, setup, load, reachable }: { syllabus: Syllabus; setup: PaperSetup; load: (conceptId: string) => Promise<Concept>; reachable?: (leaf: Leaf) => boolean }): Promise<Assembled> {
  const plan = conceptPlan(syllabus, setup.units, setup.seed, reachable);
  if (!plan.length) return { questions: [], marks: 0, loaded: 0, searchedAll: true };
  const fetched = new Map<string, Concept>();
  let count = Math.min(plan.length, firstBatch(setup.marks));
  for (;;) {
    const slots = plan.slice(0, count);
    // Each lesson is fetched once, however many rounds it takes.
    await Promise.all(slots.filter((slot) => !fetched.has(slot.conceptId)).map(async (slot) => { fetched.set(slot.conceptId, await load(slot.conceptId)); }));
    const concepts = slots.map((slot) => fetched.get(slot.conceptId)!);
    const built = buildPaper(slots.flatMap((slot, index) => concepts[index].questions.map((question) => ({ slot, question }))), setup);
    const searchedAll = count >= plan.length;
    if (built.marks >= goodEnough(setup.marks) || searchedAll || count >= mostLessons) return { ...built, loaded: count, searchedAll };
    count = Math.min(plan.length, count + growBy);
  }
}

const styleWords: Record<PaperKind, string> = { mcq: "multiple-choice", structured: "structured", practical: "practical-skills", mixed: "exam-style" };

/** A plain sentence when the paper holds fewer marks than were asked for, or undefined when it holds them all. */
export function shortfallNote(setup: Pick<PaperSetup, "kind" | "marks">, built: Pick<Assembled, "marks" | "searchedAll">): string | undefined {
  if (built.marks >= setup.marks) return undefined;
  if (built.marks >= goodEnough(setup.marks)) return `This paper has ${built.marks} marks, not ${setup.marks}: the questions available do not add up to exactly ${setup.marks}.`;
  return `This paper has ${built.marks} marks, fewer than the ${setup.marks} you asked for. ${built.searchedAll ? `The units you chose do not have enough ${styleWords[setup.kind]} questions to fill it.` : `We could not find enough ${styleWords[setup.kind]} questions in the lessons we looked through.`}`;
}

// ---------- a sitting ----------

export type Answer = { score: number; max: number; at: number };

/** A paper being sat, or just finished and shown in the results. Saved as it goes, so a reload picks up where it was. */
export type Sitting = {
  id: string;
  setup: PaperSetup;
  questions: PaperQuestion[];
  /** Minutes allowed, or null when untimed. Fixed when the paper starts. */
  minutes: number | null;
  startedAt: number;
  finishedAt: number | null;
  /** By question id. A question with no answer was left blank. */
  answers: Record<string, Answer>;
  /** Question ids flagged for review. */
  flagged: string[];
  /** Index of the question on screen. */
  current: number;
  /** Plain-words note shown with the paper, e.g. that it is shorter than asked for. */
  note?: string;
};

export function startSitting(setup: PaperSetup, built: BuiltPaper, now: number, note?: string): Sitting {
  return {
    id: `${now.toString(36)}-${setup.seed.toString(36)}`,
    setup,
    questions: built.questions,
    minutes: resolveMinutes(setup.timing, built.marks),
    startedAt: now,
    finishedAt: null,
    answers: {},
    flagged: [],
    current: 0,
    ...(note ? { note } : {}),
  };
}

/** When the clock runs out, in milliseconds since 1970, or null when untimed. Worked out from timestamps, so a reload cannot lose time. */
export const deadlineOf = (sitting: Pick<Sitting, "minutes" | "startedAt">): number | null => (sitting.minutes === null ? null : sitting.startedAt + sitting.minutes * 60_000);
export function remainingMs(sitting: Pick<Sitting, "minutes" | "startedAt">, now: number): number | null {
  const deadline = deadlineOf(sitting);
  return deadline === null ? null : Math.max(0, deadline - now);
}
export const isTimeUp = (sitting: Sitting, now: number) => sitting.finishedAt === null && remainingMs(sitting, now) === 0;

/** Keeps the first answer to a question (the card is answered once); ignores unknown questions and a finished paper. */
export function answerQuestion(sitting: Sitting, questionId: string, outcome: { score: number; max: number }, now: number): Sitting {
  if (sitting.finishedAt !== null || sitting.answers[questionId] || !sitting.questions.some((question) => question.id === questionId)) return sitting;
  return { ...sitting, answers: { ...sitting.answers, [questionId]: { score: outcome.score, max: outcome.max, at: now } } };
}
export const toggleFlag = (sitting: Sitting, questionId: string): Sitting => (sitting.finishedAt !== null ? sitting : { ...sitting, flagged: sitting.flagged.includes(questionId) ? sitting.flagged.filter((id) => id !== questionId) : [...sitting.flagged, questionId] });
export const goTo = (sitting: Sitting, index: number): Sitting => ({ ...sitting, current: Math.min(Math.max(0, Math.floor(index)), Math.max(0, sitting.questions.length - 1)) });
/** Ends the paper. A paper ended after its time ran out is stamped with the moment the clock hit zero. */
export function finishSitting(sitting: Sitting, now: number): Sitting {
  if (sitting.finishedAt !== null) return sitting;
  const deadline = deadlineOf(sitting);
  return { ...sitting, finishedAt: deadline === null ? now : Math.min(now, deadline) };
}

export type UnitResult = { unit: string; earned: number; available: number; questions: number; answered: number };
export type LostQuestion = { number: number; question: PaperQuestion; earned: number; lost: number; answered: boolean };
export type ReviseLeaf = { leaf: string; unit: string; lost: number; questions: number };
export type Summary = {
  earned: number;
  available: number;
  percent: number;
  answered: number;
  unanswered: number;
  flagged: number;
  /** Seconds from start to finish (or to `now` while the paper is still open). */
  seconds: number;
  byUnit: UnitResult[];
  lost: LostQuestion[];
  revise: ReviseLeaf[];
};

/** Marks and the breakdowns shown at the end. Questions left blank score nothing but still count in the total. */
export function summarise(sitting: Sitting, now: number = sitting.finishedAt ?? sitting.startedAt): Summary {
  let earned = 0, available = 0, answered = 0;
  const units = new Map<string, UnitResult>(), lost: LostQuestion[] = [], leaves = new Map<string, ReviseLeaf>();
  sitting.questions.forEach((question, index) => {
    const answer = sitting.answers[question.id];
    const score = answer ? Math.min(answer.score, question.marks) : 0;
    earned += score; available += question.marks; if (answer) answered++;
    const unit = units.get(question.unit) ?? { unit: question.unit, earned: 0, available: 0, questions: 0, answered: 0 };
    unit.earned += score; unit.available += question.marks; unit.questions++; if (answer) unit.answered++;
    units.set(question.unit, unit);
    if (score < question.marks) {
      lost.push({ number: index + 1, question, earned: score, lost: question.marks - score, answered: Boolean(answer) });
      const leaf = leaves.get(question.leaf) ?? { leaf: question.leaf, unit: question.unit, lost: 0, questions: 0 };
      leaf.lost += question.marks - score; leaf.questions++;
      leaves.set(question.leaf, leaf);
    }
  });
  const end = sitting.finishedAt ?? now;
  return {
    earned, available, percent: available ? Math.round((earned / available) * 100) : 0, answered, unanswered: sitting.questions.length - answered, flagged: sitting.flagged.length,
    seconds: Math.max(0, Math.round((end - sitting.startedAt) / 1000)),
    byUnit: [...units.values()],
    lost,
    revise: [...leaves.values()].sort((a, b) => b.lost - a.lost || b.questions - a.questions),
  };
}

// ---------- the record kept in the browser ----------

/** One finished paper in the history list. */
export type PastSitting = {
  id: string;
  /** When it finished, in milliseconds since 1970. */
  at: number;
  setup: PaperSetup;
  /** The scope in words, e.g. "Whole syllabus" or "Units 3 and 7". */
  scope: string;
  earned: number;
  available: number;
  percent: number;
  seconds: number;
  minutes: number | null;
  questions: number;
};
export type PaperRecord = { active: Sitting | null; history: PastSitting[] };
/** The store record for one course's papers (see lib/study/store.ts). */
export const paperStoreName = (syllabusId: string) => `papers:${syllabusId}`;
export const emptyRecord: PaperRecord = { active: null, history: [] };
export const historyLimit = 20;

export function pastSitting(sitting: Sitting, scope: string): PastSitting {
  const summary = summarise(sitting);
  return { id: sitting.id, at: sitting.finishedAt ?? sitting.startedAt, setup: sitting.setup, scope, earned: summary.earned, available: summary.available, percent: summary.percent, seconds: summary.seconds, minutes: sitting.minutes, questions: sitting.questions.length };
}
export const addHistory = (history: readonly PastSitting[], entry: PastSitting): PastSitting[] => [entry, ...history.filter((item) => item.id !== entry.id)].slice(0, historyLimit);

/** The scope in words. Unit numbers (the syllabus "ref") are used when units have them. */
export function scopeLabel(setup: Pick<PaperSetup, "units">, syllabus: Syllabus): string {
  const units = unitsOf(syllabus);
  if (!setup.units.length || setup.units.length >= units.length) return "Whole syllabus";
  const chosen = units.filter((unit) => setup.units.includes(unit.slug));
  if (!chosen.length) return "Whole syllabus";
  if (chosen.length <= 2) return chosen.map((unit) => unit.title).join(" and ");
  const names = chosen.map((unit) => unit.ref ?? unit.title);
  return `${chosen.length} units: ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isSitting = (value: unknown): value is Sitting => isObject(value) && typeof value.id === "string" && isObject(value.setup) && Array.isArray(value.questions) && value.questions.length > 0 && typeof value.startedAt === "number" && isObject(value.answers) && Array.isArray(value.flagged);
const isPast = (value: unknown): value is PastSitting => isObject(value) && typeof value.id === "string" && typeof value.at === "number" && typeof value.earned === "number" && typeof value.available === "number" && isObject(value.setup);

/** Whatever was stored, as a record the screens can trust. Damaged or old data becomes an empty record rather than an error. */
export function readRecord(raw: unknown): PaperRecord {
  if (!isObject(raw)) return emptyRecord;
  return { active: isSitting(raw.active) ? raw.active : null, history: Array.isArray(raw.history) ? raw.history.filter(isPast).slice(0, historyLimit) : [] };
}

// ---------- words for times ----------

/** 1:05:09 or 12:30 (minutes and seconds), for the countdown. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${two(minutes)}:${two(seconds)}`;
}
/** "27 min 14 s", "1 h 05 min" or "40 s", for time used. */
export function duration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), rest = total % 60;
  if (hours) return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  if (minutes) return `${minutes} min ${String(rest).padStart(2, "0")} s`;
  return `${rest} s`;
}
/** What the screen announces as the clock runs down, or "" between milestones. */
export function milestone(remaining: number | null): string {
  if (remaining === null) return "";
  if (remaining <= 0) return "Time is up.";
  if (remaining <= 60_000) return "One minute left.";
  if (remaining <= 300_000) return "Five minutes left.";
  if (remaining <= 600_000) return "Ten minutes left.";
  return "";
}
