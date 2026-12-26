import { coverage, type Progress } from "@/lib/content/progress";
import { unitsOf, type Leaf, type Unit } from "@/lib/content/syllabus";
import type { Syllabus } from "@/lib/content/types";
import { checkKeyOf, daysSince, lastPractised, type PracticeDates } from "./gaps";

// The exam readiness estimate. One number, 0 to 100, worked out from the student's own practice and nothing else. It is
// NOT a predicted grade and says nothing about how an exam board will mark; it answers "how much of this syllabus have I
// practised, and how well?". Everything here is pure so each step is unit-tested.
//
//   readiness = coverage x quality
//
//   coverage  how much of the syllabus is covered. A lesson counts as fully covered once the student has solved half of
//             its questions (rounded up). A subtopic's coverage is the average over its lessons, and the syllabus's is the
//             average over its subtopics, so a subtopic you have not started counts as 0.
//             Subtopics with no practice questions yet are not counted at all.
//   quality   a weighted mix of three things measured on the practice the student HAS done:
//               accuracy (weight 50)  share of the last ten answers in each lesson that were fully right, pooled
//               checks   (weight 30)  the latest topic check score, averaged over the subtopics that have one
//               recency  (weight 20)  how fresh the practice is: 100 % within 7 days of the last practice, then down by
//                                     1 point a day to a floor of 20 %, averaged over practised subtopics that have a date
//             A part with nothing to measure (no checks taken, no dates recorded) is left out and the other weights are
//             scaled up, so a student is never marked down for something they have not had the chance to do.
//
// Every part only goes up when the student answers more questions correctly, so a correct answer never lowers the estimate.

export const minAnswers = 10;
export const qualityWeights = { accuracy: 50, checks: 30, recency: 20 } as const;
/** A lesson is covered once this share of its questions is solved. */
export const coveredShare = 0.5;

/** 1 within a week of the last practice, then 1 point a day down to 0.2. */
export const freshness = (days: number) => (days <= 7 ? 1 : Math.max(0.2, 1 - (days - 7) / 100));

export type LeafStat = {
  slug: string;
  title: string;
  unitSlug: string;
  index: number;
  /** False when none of the subtopic's lessons has a practice question yet. Such a subtopic is left out of the estimate. */
  counted: boolean;
  questions: number;
  solved: number;
  /** Questions still to solve before every lesson of the subtopic counts as covered. */
  shortfall: number;
  /** 0 to 1. */
  cover: number;
  attempts: number;
  /** Fully right answers and all answers among the last ten in each lesson, pooled. */
  correct: number;
  answers: number;
  /** 0 to 1, or null when the subtopic has no practice or no recorded date. */
  fresh: number | null;
  days: number | null;
  /** The latest topic check score, 0 to 100, or null. */
  check: number | null;
};

export type Working = {
  /** Subtopics counted, and how many of them are covered (a fractional sum). */
  counted: number;
  covered: number;
  /** All below are 0 to 1; accuracy, recency and checks are null when there is nothing to measure. */
  coverage: number;
  accuracy: number | null;
  recency: number | null;
  checks: number | null;
  /** Subtopics behind the checks and recency figures. */
  checked: number;
  dated: number;
  /** The weights that were actually used after leaving out unmeasurable parts, summing to 100. */
  weights: { accuracy: number; checks: number; recency: number };
  quality: number;
  /** 0 to 100, not rounded. */
  readiness: number;
  /** Answers behind the accuracy figure (the last ten in each lesson, pooled). Not the same as Readiness.answers, which counts every answer ever given. */
  windowAnswers: number;
};

/** Plain facts about each subtopic, from the practice record. Reuses coverage() from lib/content/progress.ts for question counts. */
export function leafStats(progress: Progress, syllabus: Pick<Syllabus, "id">, leaves: readonly Leaf[], options: { dates?: PracticeDates; now?: number } = {}): LeafStat[] {
  const now = options.now ?? Date.now();
  return leaves.map((leaf): LeafStat => {
    let questions = 0, solved = 0, shortfall = 0, share = 0, lessons = 0, correct = 0, answers = 0, attempts = 0;
    for (const id of leaf.concepts) {
      const total = coverage(progress, [id]);
      const recent = progress.concepts[id]?.recent ?? [];
      attempts += progress.concepts[id]?.attempts ?? 0;
      correct += recent.reduce((sum, value) => sum + value, 0);
      answers += recent.length;
      if (!total.total) continue;
      const target = Math.max(1, Math.ceil(total.total * coveredShare));
      questions += total.total; solved += total.solved; lessons++;
      shortfall += Math.max(0, target - total.solved);
      share += Math.min(1, total.solved / target);
    }
    const lastAt = attempts > 0 ? lastPractised(leaf.concepts, options.dates) : null;
    const days = lastAt === null ? null : daysSince(lastAt, now);
    const check = progress.checks[checkKeyOf(syllabus, leaf)];
    return {
      slug: leaf.slug, title: leaf.title, unitSlug: leaf.unit.slug, index: leaf.index,
      counted: questions > 0, questions, solved, shortfall, cover: lessons ? share / lessons : 0,
      attempts, correct, answers, fresh: days === null ? null : freshness(days), days, check: check ? check.last : null,
    };
  });
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** The estimate for a set of subtopics, with every figure it was built from. */
export function combine(stats: readonly LeafStat[]): Working {
  const counted = stats.filter((stat) => stat.counted);
  const covered = counted.reduce((sum, stat) => sum + stat.cover, 0);
  const coverageShare = counted.length ? covered / counted.length : 0;
  const answers = counted.reduce((sum, stat) => sum + stat.answers, 0);
  const accuracy = answers ? counted.reduce((sum, stat) => sum + stat.correct, 0) / answers : null;
  const fresh = counted.flatMap((stat) => (stat.fresh === null ? [] : [stat.fresh]));
  const checked = counted.flatMap((stat) => (stat.check === null ? [] : [stat.check / 100]));
  const recency = mean(fresh), checks = mean(checked);
  const parts = { accuracy, checks, recency };
  const used = (Object.keys(parts) as (keyof typeof parts)[]).filter((key) => parts[key] !== null);
  const weightSum = used.reduce((sum, key) => sum + qualityWeights[key], 0);
  const weights = { accuracy: 0, checks: 0, recency: 0 };
  for (const key of used) weights[key] = (qualityWeights[key] / weightSum) * 100;
  const quality = weightSum ? used.reduce((sum, key) => sum + (parts[key] as number) * qualityWeights[key], 0) / weightSum : 0;
  return { counted: counted.length, covered, coverage: coverageShare, accuracy, recency, checks, checked: checked.length, dated: fresh.length, weights, quality, readiness: Math.min(100, Math.max(0, coverageShare * quality * 100)), windowAnswers: answers };
}

const bands = [
  { below: 20, label: "Just starting" },
  { below: 40, label: "Early stages" },
  { below: 60, label: "Building up" },
  { below: 80, label: "Well on the way" },
  { below: 101, label: "Well prepared" },
] as const;
export const readinessBand = (percent: number) => bands.find((band) => percent < band.below)!.label;

export type RaiseKind = "practise" | "revise" | "refresh";
export type Raiser = { slug: string; title: string; unit: string; kind: RaiseKind; /** Points of readiness it would add (not rounded). */ gain: number; why: string };
export type UnitReadiness = { slug: string; ref?: string; title: string; subtopics: number; counted: number; working: Working };

export type Readiness = {
  /** False until the student has answered `minAnswers` questions in this syllabus; no estimate is given before then. */
  ready: boolean;
  answers: number;
  answersNeeded: number;
  /** 0 to 100, rounded. 0 when not ready. */
  percent: number;
  band: string;
  working: Working;
  units: UnitReadiness[];
  /** The three changes that would add most, largest first. */
  raisers: Raiser[];
  /** Subtopics left out because they have no practice questions yet. */
  uncounted: number;
  /** Subtopics (with practice questions) the student has answered at least one question in. */
  practised: number;
};

/** Estimates what would happen to the whole estimate if one subtopic changed in a stated way. */
function whatIf(stat: LeafStat, kind: RaiseKind, rate: number): LeafStat {
  if (kind === "practise") return { ...stat, cover: 1, answers: stat.answers + stat.shortfall, correct: stat.correct + stat.shortfall * rate, fresh: 1, days: 0 };
  if (kind === "revise") return { ...stat, correct: Math.max(stat.correct, stat.answers * 0.8), fresh: 1, days: 0 };
  return { ...stat, fresh: 1, days: 0 };
}

function describe(stat: LeafStat, kind: RaiseKind): string {
  if (kind === "practise") return stat.solved ? `Solve about ${stat.shortfall} more ${stat.shortfall === 1 ? "question" : "questions"} here: you have solved ${stat.solved} of ${stat.questions}.` : `Not started. Solve about ${stat.shortfall} ${stat.shortfall === 1 ? "question" : "questions"} to cover it.`;
  if (kind === "revise") return `Your recent answers here are ${Math.round((stat.correct / stat.answers) * 100)}% right. Getting them to 80% would help.`;
  return `You last practised this ${stat.days === 1 ? "yesterday" : `${stat.days} days ago`}. A short session would bring it back up.`;
}

/**
 * The whole estimate for a syllabus. `include` can leave out subtopics the student cannot open. Returns ready: false (and a
 * percent of 0) until `minAnswers` answers exist, so the screen can say so instead of showing a number built on nothing.
 */
export function estimateReadiness(progress: Progress, syllabus: Syllabus, options: { dates?: PracticeDates; now?: number; include?: (leaf: Leaf) => boolean } = {}): Readiness {
  const units: Unit[] = unitsOf(syllabus).map((unit) => ({ ...unit, leaves: unit.leaves.filter((leaf) => (options.include ? options.include(leaf) : true)) })).filter((unit) => unit.leaves.length);
  const leaves = units.flatMap((unit) => unit.leaves);
  const stats = leafStats(progress, syllabus, leaves, options);
  const working = combine(stats);
  const answers = [...new Set(leaves.flatMap((leaf) => leaf.concepts))].reduce((sum, id) => sum + (progress.concepts[id]?.attempts ?? 0), 0);
  const ready = answers >= minAnswers;
  const percent = ready ? Math.round(working.readiness) : 0;

  const byUnit = new Map<string, LeafStat[]>();
  for (const stat of stats) byUnit.set(stat.unitSlug, [...(byUnit.get(stat.unitSlug) ?? []), stat]);
  const unitRows = units.map((unit): UnitReadiness => {
    const own = byUnit.get(unit.slug) ?? [];
    return { slug: unit.slug, ref: unit.ref, title: unit.title, subtopics: unit.leaves.length, counted: own.filter((stat) => stat.counted).length, working: combine(own) };
  });

  const raisers: Raiser[] = [];
  if (ready) {
    // Assume extra practice is answered as accurately as the student answers now.
    const rate = working.accuracy ?? 0.7;
    for (const stat of stats) {
      if (!stat.counted) continue;
      const kinds: RaiseKind[] = [];
      if (stat.cover < 1) kinds.push("practise");
      if (stat.answers >= 4 && stat.correct / stat.answers < 0.6) kinds.push("revise");
      if (stat.fresh !== null && stat.fresh < 0.9) kinds.push("refresh");
      let best: Raiser | null = null;
      for (const kind of kinds) {
        const changed = stats.map((other) => (other === stat ? whatIf(stat, kind, rate) : other));
        const gain = combine(changed).readiness - working.readiness;
        if (gain > 0.05 && (!best || gain > best.gain)) best = { slug: stat.slug, title: stat.title, unit: units.find((unit) => unit.slug === stat.unitSlug)?.title ?? "", kind, gain, why: describe(stat, kind) };
      }
      if (best) raisers.push(best);
    }
    const order = new Map(stats.map((stat) => [stat.slug, stat.index]));
    raisers.sort((a, b) => b.gain - a.gain || (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
  }

  return {
    ready, answers, answersNeeded: Math.max(0, minAnswers - answers), percent, band: readinessBand(percent), working, units: unitRows,
    raisers: raisers.slice(0, 3), uncounted: stats.filter((stat) => !stat.counted).length, practised: stats.filter((stat) => stat.counted && stat.attempts > 0).length,
  };
}
