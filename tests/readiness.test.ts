import { describe, expect, it } from "vitest";
import { getStudySyllabus, leavesOf, unitsOf, conceptsOf } from "@/lib/content/syllabus";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import type { Progress } from "@/lib/content/progress";
import type { PracticeDates } from "@/lib/study/gaps";
import { combine, estimateReadiness, freshness, leafStats, minAnswers, qualityWeights, readinessBand } from "@/lib/study/readiness";

const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
const leaves = leavesOf(syllabus), units = unitsOf(syllabus), concepts = conceptsOf(syllabus);
const now = new Date(2026, 11, 26, 12).getTime();
const daysAgo = (days: number) => now - days * 86_400_000;
const none: Progress = { concepts: {}, checks: {} };
const questions = (id: string) => conceptMeta[id as ConceptId].questions;

/** A concept with `right` fully right answers then `wrong` wrong ones, solved ids q0.. */
const record = (right: number, wrong: number) => {
  const list = [...Array(right).fill(1), ...Array(wrong).fill(0)] as number[];
  return { solved: Array.from({ length: right }, (_, i) => `q${i}`), recent: list.slice(-10), attempts: list.length };
};
const withConcept = (progress: Progress, id: string, right: number, wrong: number): Progress => ({ ...progress, concepts: { ...progress.concepts, [id]: record(right, wrong) } });

/** Every question solved, every recent answer right, every check 100, every date today. */
function perfect() {
  const progress: Progress = { concepts: {}, checks: {} };
  const dates: Record<string, number> = {};
  for (const id of concepts) { progress.concepts[id] = { solved: Array.from({ length: questions(id) }, (_, i) => `q${i}`), recent: Array(10).fill(1), attempts: questions(id) }; dates[id] = now; }
  for (const leaf of leaves) progress.checks[`${syllabus.id}:${leaf.slug}`] = { best: 100, last: 100, attempts: 1 };
  return { progress, dates };
}

/** A small seeded random generator so the property tests are repeatable. */
function random(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function randomProgress(next: () => number): { progress: Progress; dates: Record<string, number> } {
  const progress: Progress = { concepts: {}, checks: {} };
  const dates: Record<string, number> = {};
  for (const id of concepts) {
    if (next() < 0.55) continue;
    const answers = 1 + Math.floor(next() * 14), recent = Array.from({ length: Math.min(10, answers) }, () => (next() < 0.6 ? 1 : 0));
    const solved = Math.min(questions(id), Math.floor(next() * (answers + 1)));
    progress.concepts[id] = { solved: Array.from({ length: solved }, (_, i) => `q${i}`), recent, attempts: answers };
    if (next() < 0.7) dates[id] = daysAgo(Math.floor(next() * 120));
  }
  for (const leaf of leaves) if (next() < 0.2) { const score = Math.floor(next() * 101); progress.checks[`${syllabus.id}:${leaf.slug}`] = { best: score, last: score, attempts: 1 }; }
  return { progress, dates };
}

describe("readiness: no data", () => {
  it("gives no estimate before ten answers and says how many are still needed", () => {
    const result = estimateReadiness(none, syllabus, { now });
    expect(result.ready).toBe(false);
    expect(result.percent).toBe(0);
    expect(result.answers).toBe(0);
    expect(result.answersNeeded).toBe(minAnswers);
    expect(result.raisers).toEqual([]);
    expect(result.working.readiness).toBe(0);
    const some = estimateReadiness(withConcept(none, leaves[0].concepts[0], 3, 1), syllabus, { now });
    expect(some.ready).toBe(false);
    expect(some.answers).toBe(4);
    expect(some.answersNeeded).toBe(6);
  });

  it("gives an estimate at ten answers", () => {
    const result = estimateReadiness(withConcept(none, leaves[0].concepts[0], 8, 2), syllabus, { now });
    expect(result.ready).toBe(true);
    expect(result.answersNeeded).toBe(0);
    expect(result.percent).toBeGreaterThan(0);
  });

  it("does not count subtopics without practice questions and leaves out subtopics it is told to", () => {
    const noQuestions = { ...syllabus, tree: [{ title: "Unit", children: [{ title: "Empty", concepts: ["not-a-real-concept"] }, { title: "Real", concepts: [leaves[0].concepts[0]] }] }] };
    const result = estimateReadiness(withConcept(none, leaves[0].concepts[0], 8, 2), noQuestions, { now });
    expect(result.uncounted).toBe(1);
    expect(result.working.counted).toBe(1);
    const narrowed = estimateReadiness(withConcept(none, leaves[0].concepts[0], 8, 2), syllabus, { now, include: (leaf) => leaf.index < 2 });
    expect(narrowed.working.counted).toBe(2);
    expect(narrowed.units.reduce((sum, unit) => sum + unit.subtopics, 0)).toBe(2);
  });
});

describe("readiness: bounds", () => {
  it("stays between 0 and 100 for any practice record and always has a band", () => {
    const next = random(7);
    for (let trial = 0; trial < 120; trial++) {
      const { progress, dates } = randomProgress(next);
      const result = estimateReadiness(progress, syllabus, { dates, now });
      expect(result.percent).toBeGreaterThanOrEqual(0);
      expect(result.percent).toBeLessThanOrEqual(100);
      expect(Number.isInteger(result.percent)).toBe(true);
      expect(result.working.readiness).toBeGreaterThanOrEqual(0);
      expect(result.working.readiness).toBeLessThanOrEqual(100);
      expect(result.band.length).toBeGreaterThan(0);
      for (const unit of result.units) { expect(unit.working.readiness).toBeGreaterThanOrEqual(0); expect(unit.working.readiness).toBeLessThanOrEqual(100); }
    }
  });

  it("reaches exactly 100 only when everything is covered, accurate, checked and fresh", () => {
    const { progress, dates } = perfect();
    const result = estimateReadiness(progress, syllabus, { dates, now });
    expect(result.percent).toBe(100);
    expect(result.band).toBe("Well prepared");
    expect(result.raisers).toEqual([]);
    const noChecks = estimateReadiness({ ...progress, checks: {} }, syllabus, { dates, now });
    expect(noChecks.percent).toBe(100);
    const stale = estimateReadiness(progress, syllabus, { dates: Object.fromEntries(concepts.map((id) => [id, daysAgo(200)])), now });
    expect(stale.percent).toBeLessThan(100);
    expect(stale.percent).toBeGreaterThan(80);
  });

  it("does not move for a record whose answers are all wrong", () => {
    let progress = none;
    for (const id of concepts.slice(0, 10)) progress = { ...progress, concepts: { ...progress.concepts, [id]: { solved: [], recent: Array(10).fill(0), attempts: 10 } } };
    expect(estimateReadiness(progress, syllabus, { now }).percent).toBe(0);
  });
});

describe("readiness: more correct answers never lower it", () => {
  it("holds for random records, with and without dates and checks", () => {
    const next = random(42);
    let checked = 0;
    for (let trial = 0; trial < 300; trial++) {
      const { progress, dates } = randomProgress(next);
      const id = concepts[Math.floor(next() * concepts.length)];
      const before = progress.concepts[id] ?? { solved: [], recent: [], attempts: 0 };
      if (before.solved.length >= questions(id)) continue;
      const after: Progress = { ...progress, concepts: { ...progress.concepts, [id]: { solved: [...before.solved, `new-${trial}`], recent: [...before.recent, 1].slice(-10), attempts: before.attempts + 1 } } };
      const useDates = next() < 0.8;
      const was = estimateReadiness(progress, syllabus, { dates: useDates ? dates : undefined, now });
      const is = estimateReadiness(after, syllabus, { dates: useDates ? { ...dates, [id]: now } : undefined, now });
      expect(is.working.readiness).toBeGreaterThanOrEqual(was.working.readiness - 1e-9);
      expect(is.percent).toBeGreaterThanOrEqual(was.percent);
      checked++;
    }
    expect(checked).toBeGreaterThan(250);
  });

  it("holds when a correct answer repeats a question already solved", () => {
    const next = random(9);
    for (let trial = 0; trial < 100; trial++) {
      const { progress, dates } = randomProgress(next);
      const withData = Object.keys(progress.concepts);
      if (!withData.length) continue;
      const id = withData[Math.floor(next() * withData.length)], before = progress.concepts[id];
      const after: Progress = { ...progress, concepts: { ...progress.concepts, [id]: { ...before, recent: [...before.recent, 1].slice(-10), attempts: before.attempts + 1 } } };
      expect(estimateReadiness(after, syllabus, { dates: { ...dates, [id]: now }, now }).working.readiness).toBeGreaterThanOrEqual(estimateReadiness(progress, syllabus, { dates, now }).working.readiness - 1e-9);
    }
  });

  it("rises when a first subtopic is covered well", () => {
    const base = withConcept(none, leaves[0].concepts[0], 6, 0);
    const more = withConcept(base, leaves[1].concepts[0], 6, 0);
    expect(estimateReadiness(more, syllabus, { now }).working.readiness).toBeGreaterThan(estimateReadiness(base, syllabus, { now }).working.readiness);
  });
});

describe("readiness: the working adds up", () => {
  it("is coverage times quality, with the weights shown", () => {
    let progress = withConcept(none, leaves[0].concepts[0], 6, 2);
    progress = { ...progress, checks: { [`${syllabus.id}:${leaves[0].slug}`]: { best: 70, last: 60, attempts: 2 } } };
    const dates: PracticeDates = { [leaves[0].concepts[0]]: daysAgo(37) };
    const { working } = estimateReadiness(progress, syllabus, { dates, now });
    expect(working.accuracy).toBeCloseTo(6 / 8);
    expect(working.checks).toBeCloseTo(0.6);
    expect(working.recency).toBeCloseTo(0.7);
    const quality = (0.75 * qualityWeights.accuracy + 0.6 * qualityWeights.checks + 0.7 * qualityWeights.recency) / 100;
    expect(working.quality).toBeCloseTo(quality);
    expect(working.readiness).toBeCloseTo(working.coverage * quality * 100);
    expect(working.weights.accuracy + working.weights.checks + working.weights.recency).toBeCloseTo(100);
  });

  it("leaves out a part with nothing to measure and scales the other weights up", () => {
    const { working } = estimateReadiness(withConcept(none, leaves[0].concepts[0], 8, 2), syllabus, { now });
    expect(working.checks).toBeNull();
    expect(working.recency).toBeNull();
    expect(working.weights).toEqual({ accuracy: 100, checks: 0, recency: 0 });
    expect(working.quality).toBeCloseTo(0.8);
  });

  it("counts a lesson as covered once half its questions are solved", () => {
    const id = leaves[0].concepts[0], total = questions(id), target = Math.ceil(total / 2);
    const stat = (solved: number) => leafStats({ concepts: { [id]: { ...record(solved, 0), solved: Array.from({ length: solved }, (_, i) => `q${i}`) } }, checks: {} }, syllabus, [{ ...leaves[0], concepts: [id] }], { now })[0];
    expect(stat(0).cover).toBe(0);
    expect(stat(target).cover).toBe(1);
    expect(stat(target - 1).cover).toBeCloseTo((target - 1) / target);
    expect(stat(total).cover).toBe(1);
    expect(stat(target).shortfall).toBe(0);
    expect(stat(0).shortfall).toBe(target);
  });

  it("measures freshness: full for a week, then a point a day down to a floor of 20 per cent", () => {
    expect(freshness(0)).toBe(1);
    expect(freshness(7)).toBe(1);
    expect(freshness(37)).toBeCloseTo(0.7);
    expect(freshness(107)).toBeCloseTo(0.2);
    expect(freshness(1000)).toBe(0.2);
  });

  it("names bands from 0 to 100 without gaps", () => {
    expect(readinessBand(0)).toBe("Just starting");
    expect(readinessBand(19)).toBe("Just starting");
    expect(readinessBand(20)).toBe("Early stages");
    expect(readinessBand(59)).toBe("Building up");
    expect(readinessBand(60)).toBe("Well on the way");
    expect(readinessBand(80)).toBe("Well prepared");
    expect(readinessBand(100)).toBe("Well prepared");
    for (let percent = 0; percent <= 100; percent++) expect(readinessBand(percent)).toBeTruthy();
  });

  it("combines no subtopics into zero", () => {
    expect(combine([]).readiness).toBe(0);
  });
});

describe("readiness: units and what would raise it", () => {
  const progress = withConcept(withConcept(withConcept(none, leaves[0].concepts[0], 8, 2), leaves[1].concepts[0], 2, 8), leaves[2].concepts[0], 6, 0);
  const dates: PracticeDates = { [leaves[0].concepts[0]]: daysAgo(60), [leaves[1].concepts[0]]: daysAgo(1), [leaves[2].concepts[0]]: daysAgo(2) };

  it("gives one bar per unit, in syllabus order, and each is within 0 to 100", () => {
    const result = estimateReadiness(progress, syllabus, { dates, now });
    expect(result.units.map((unit) => unit.slug)).toEqual(units.map((unit) => unit.slug));
    expect(result.units[0].working.readiness).toBeGreaterThan(0);
    expect(result.units[result.units.length - 1].working.readiness).toBe(0);
    expect(result.units.reduce((sum, unit) => sum + unit.subtopics, 0)).toBe(leaves.length);
  });

  it("names at most three changes, largest gain first, each a real subtopic with a reason", () => {
    const result = estimateReadiness(progress, syllabus, { dates, now });
    expect(result.raisers.length).toBeGreaterThan(0);
    expect(result.raisers.length).toBeLessThanOrEqual(3);
    const gains = result.raisers.map((item) => item.gain);
    expect(gains).toEqual([...gains].sort((a, b) => b - a));
    for (const item of result.raisers) {
      expect(leaves.map((leaf) => leaf.slug)).toContain(item.slug);
      expect(item.gain).toBeGreaterThan(0);
      expect(item.why.length).toBeGreaterThan(10);
      expect(["practise", "revise", "refresh"]).toContain(item.kind);
    }
    expect(new Set(result.raisers.map((item) => item.slug)).size).toBe(result.raisers.length);
  });

  it("suggests revising a weak subtopic and refreshing a stale one when coverage is already complete", () => {
    const [a, b] = [leaves[0].concepts[0], leaves[1].concepts[0]];
    const small = { ...syllabus, tree: [{ title: "Unit", children: [{ title: "A", concepts: [a] }, { title: "B", concepts: [b] }] }] };
    const solvedHalf = (id: string) => Array.from({ length: Math.ceil(questions(id) / 2) }, (_, i) => `q${i}`);
    const progress: Progress = {
      concepts: { [a]: { solved: solvedHalf(a), recent: Array(10).fill(1), attempts: 10 }, [b]: { solved: solvedHalf(b), recent: Array(10).fill(0).map((_, i) => (i < 2 ? 1 : 0)), attempts: 10 } },
      checks: {},
    };
    const result = estimateReadiness(progress, small, { dates: { [a]: daysAgo(100), [b]: daysAgo(1) }, now });
    expect(result.raisers.map((item) => [item.title, item.kind])).toEqual(expect.arrayContaining([["B", "revise"], ["A", "refresh"]]));
    expect(result.raisers.some((item) => item.kind === "practise")).toBe(false);
    const revise = result.raisers.find((item) => item.kind === "revise")!;
    expect(revise.why).toMatch(/20% right/);
    expect(result.raisers.find((item) => item.kind === "refresh")!.why).toMatch(/100 days ago/);
  });

  it("promises no more than the model gives: doing the top change really adds about that many points", () => {
    const base = estimateReadiness(progress, syllabus, { dates, now });
    const top = base.raisers[0];
    expect(top.gain).toBeGreaterThan(0);
    expect(top.gain).toBeLessThan(100 - base.working.readiness + 1e-9);
  });
});

describe("readiness works for physics as well as chemistry", () => {
  const physics = getStudySyllabus("physics", "cambridge", "igcse")!;
  const physicsLeaves = leavesOf(physics);
  it("counts physics subtopics and estimates from physics practice", () => {
    const withQuestions = physicsLeaves.filter((leaf) => leaf.concepts.some((id) => (conceptMeta[id as ConceptId]?.questions ?? 0) > 0));
    expect(withQuestions.length).toBeGreaterThan(10);
    const id = withQuestions[0].concepts.find((concept) => (conceptMeta[concept as ConceptId]?.questions ?? 0) > 0)!;
    const progress = withConcept(none, id, 8, 2);
    const result = estimateReadiness(progress, physics, { now });
    expect(result.ready).toBe(true);
    expect(result.percent).toBeGreaterThan(0);
    expect(result.units).toHaveLength(unitsOf(physics).length);
    expect(result.raisers.length).toBeGreaterThan(0);
  });
});
