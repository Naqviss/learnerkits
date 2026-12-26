import { describe, expect, it } from "vitest";
import { getStudySyllabus, leavesOf } from "@/lib/content/syllabus";
import type { Progress } from "@/lib/content/progress";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import { dayWords, daysSince, graceDays, lastPractised, leafGap, rankGaps, totalAttempts, weakestLeaves, type PracticeDates } from "@/lib/study/gaps";

const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
const leaves = leavesOf(syllabus);
const now = new Date(2026, 11, 26, 12).getTime();
const daysAgo = (days: number) => now - days * 86_400_000;
const outcomes = (right: number, wrong: number) => [...Array(right).fill(1), ...Array(wrong).fill(0)] as number[];

/** Practice on a leaf's first lesson: `right` fully right answers followed by `wrong` wrong ones. */
function put(progress: Progress, leafIndex: number, right: number, wrong: number, check?: number): Progress {
  const leaf = leaves[leafIndex], id = leaf.concepts[0], list = outcomes(right, wrong);
  return {
    concepts: { ...progress.concepts, [id]: { solved: Array.from({ length: right }, (_, i) => `q${i}`), recent: list.slice(-10), attempts: list.length } },
    checks: check === undefined ? progress.checks : { ...progress.checks, [`${syllabus.id}:${leaf.slug}`]: { best: check, last: check, attempts: 1 } },
  };
}
const none: Progress = { concepts: {}, checks: {} };
const datesFor = (leafIndex: number, days: number): PracticeDates => ({ [leaves[leafIndex].concepts[0]]: daysAgo(days) });
const gap = (progress: Progress, leafIndex: number, dates?: PracticeDates) => leafGap(progress, syllabus, leaves[leafIndex], { dates, now });

describe("the test fixture", () => {
  it("uses leaves with real questions", () => {
    expect(leaves.length).toBeGreaterThan(20);
    for (const leaf of leaves.slice(0, 6)) expect(conceptMeta[leaf.concepts[0] as ConceptId].questions).toBeGreaterThanOrEqual(9);
  });
});

describe("gap states", () => {
  it("calls a subtopic with no answers new", () => {
    const g = gap(none, 0);
    expect(g.state).toBe("new");
    expect(g.reason).toMatch(/No questions answered/);
    expect(g.attempts).toBe(0);
  });

  it("calls fewer than four recent answers early, whatever they were", () => {
    expect(gap(put(none, 0, 3, 0), 0).state).toBe("early");
    expect(gap(put(none, 0, 0, 3), 0).state).toBe("early");
    expect(gap(put(none, 0, 3, 0), 0).reason).toBe("3 attempts, 3 solved; too few answers to judge yet.");
  });

  it("calls accuracy below 60 per cent shaky and 60 or more secure", () => {
    expect(gap(put(none, 0, 5, 5), 0).state).toBe("shaky");
    expect(gap(put(none, 0, 5, 5), 0).accuracy).toBe(50);
    expect(gap(put(none, 0, 6, 4), 0).state).toBe("secure");
  });

  it("lets a weak latest topic check make a subtopic shaky even when practice answers look fine", () => {
    const g = gap(put(none, 0, 9, 1, 30), 0);
    expect(g.state).toBe("shaky");
    expect(g.reason).toMatch(/last topic check 30%/);
    expect(gap(put(none, 0, 9, 1, 70), 0).state).toBe("secure");
  });

  it("explains itself in plain words with the counts and how long since the last practice", () => {
    const progress: Progress = { concepts: { [leaves[0].concepts[0]]: { solved: ["a", "b", "c", "d"], recent: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1], attempts: 12 } }, checks: {} };
    const g = gap(progress, 0, datesFor(0, 9));
    expect(g.state).toBe("shaky");
    expect(g.reason).toBe("12 attempts, 4 solved; recent answers 40% right; not practised for 9 days.");
    expect(gap(put(none, 0, 1, 0), 0).reason).toMatch(/^1 attempt, 1 solved/);
  });

  it("gives a one-line next action for each state", () => {
    expect(gap(none, 0).action).toMatch(/lesson/);
    expect(gap(put(none, 0, 2, 0), 0).action).toMatch(/few more questions/);
    expect(gap(put(none, 0, 1, 9), 0).action).toMatch(/lesson and worked examples/);
    expect(gap(put(none, 0, 5, 5), 0).action).toMatch(/practice questions/);
    expect(gap(put(none, 0, 8, 2), 0).action).toMatch(/Try the \d+ questions? you have not solved/);
    expect(gap(put(none, 0, 8, 2), 0, datesFor(0, 40)).action).toMatch(/topic check/);
  });
});

describe("the forgetting rule", () => {
  it("allows 14 days for strong subtopics (80 per cent or more) and 7 days for good ones", () => {
    expect(graceDays(80)).toBe(14);
    expect(graceDays(100)).toBe(14);
    expect(graceDays(79)).toBe(7);
    expect(graceDays(60)).toBe(7);
  });

  it("calls a good subtopic slipping on the day after its grace period, not before", () => {
    const good = put(none, 0, 7, 3);
    expect(gap(good, 0, datesFor(0, 7)).state).toBe("secure");
    expect(gap(good, 0, datesFor(0, 8)).state).toBe("slipping");
    const strong = put(none, 0, 9, 1);
    expect(gap(strong, 0, datesFor(0, 14)).state).toBe("secure");
    expect(gap(strong, 0, datesFor(0, 15)).state).toBe("slipping");
  });

  it("never calls a subtopic slipping when no practice date was recorded", () => {
    expect(gap(put(none, 0, 10, 0), 0).state).toBe("secure");
    expect(gap(put(none, 0, 10, 0), 0, {}).state).toBe("secure");
    expect(gap(put(none, 0, 10, 0), 0, { [leaves[3].concepts[0]]: daysAgo(90) }).state).toBe("secure");
  });

  it("does not hide a shaky subtopic behind the forgetting rule", () => {
    expect(gap(put(none, 0, 3, 7), 0, datesFor(0, 90)).state).toBe("shaky");
  });

  it("uses the most recent date among a subtopic's lessons", () => {
    const twoLessons = leaves.findIndex((leaf) => leaf.concepts.length >= 2);
    const [a, b] = leaves[twoLessons].concepts;
    expect(lastPractised([a, b], { [a]: daysAgo(30), [b]: daysAgo(3) })).toBe(daysAgo(3));
    expect(lastPractised([a, b], {})).toBeNull();
    expect(lastPractised([a, b], undefined)).toBeNull();
  });

  it("counts calendar days in the reader's own day, never negative", () => {
    expect(daysSince(now, now)).toBe(0);
    expect(daysSince(new Date(2026, 11, 25, 23, 59).getTime(), new Date(2026, 11, 26, 0, 1).getTime())).toBe(1);
    expect(daysSince(daysAgo(9), now)).toBe(9);
    expect(daysSince(now + 5 * 86_400_000, now)).toBe(0);
    expect(dayWords(0)).toBe("today");
    expect(dayWords(1)).toBe("yesterday");
    expect(dayWords(9)).toBe("9 days ago");
  });
});

describe("ranking", () => {
  it("puts shaky first (worst first), then slipping, then early, then not started, then secure", () => {
    let progress = none;
    progress = put(progress, 5, 4, 6);      // shaky 40%
    progress = put(progress, 6, 1, 9);      // shaky 10%
    progress = put(progress, 7, 8, 2);      // slipping (40 days ago)
    progress = put(progress, 8, 2, 0);      // early
    progress = put(progress, 9, 9, 1);      // secure
    const ranked = rankGaps(progress, syllabus, { dates: { ...datesFor(7, 40), ...datesFor(9, 1) }, now });
    const slugs = ranked.map((item) => item.slug);
    expect(slugs.slice(0, 5)).toEqual([leaves[6].slug, leaves[5].slug, leaves[7].slug, leaves[8].slug, leaves[0].slug]);
    expect(slugs[slugs.length - 1]).toBe(leaves[9].slug);
    expect(ranked.map((item) => item.state).slice(0, 5)).toEqual(["shaky", "shaky", "slipping", "early", "new"]);
    const scores = ranked.map((item) => item.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("ranks a longer-overdue slipping subtopic above a recently overdue one", () => {
    let progress = put(none, 1, 8, 2);
    progress = put(progress, 2, 8, 2);
    const ranked = rankGaps(progress, syllabus, { dates: { ...datesFor(1, 20), ...datesFor(2, 60) }, now }).filter((item) => item.state === "slipping");
    expect(ranked.map((item) => item.slug)).toEqual([leaves[2].slug, leaves[1].slug]);
  });

  it("keeps syllabus order among subtopics that are tied, and covers every subtopic that has questions", () => {
    const ranked = rankGaps(none, syllabus, { now });
    expect(ranked).toHaveLength(leaves.length);
    expect(ranked.map((item) => item.leaf.index)).toEqual(leaves.map((leaf) => leaf.index));
    expect(new Set(ranked.map((item) => item.state))).toEqual(new Set(["new"]));
  });

  it("leaves out subtopics a student cannot open, and subtopics with no practice questions yet", () => {
    expect(rankGaps(none, syllabus, { now, include: (leaf) => leaf.index < 2 }).map((item) => item.leaf.index)).toEqual([0, 1]);
    const noQuestions = { ...syllabus, tree: [{ title: "Unit", children: [{ title: "Empty", concepts: ["not-a-real-concept"] }, { title: "Real", concepts: [leaves[0].concepts[0]] }] }] };
    expect(rankGaps(none, noQuestions, { now }).map((item) => item.leaf.title)).toEqual(["Real"]);
  });

  it("is empty-safe: no data means every subtopic is new and total attempts is zero", () => {
    expect(totalAttempts(none, syllabus)).toBe(0);
    expect(totalAttempts(put(put(none, 0, 3, 2), 4, 1, 0), syllabus)).toBe(6);
  });
});

describe("weakestLeaves", () => {
  const progress = put(put(put(none, 0, 2, 8), 1, 9, 1), 2, 4, 6);

  it("returns the requested number of slugs with scores, highest need first", () => {
    const weakest = weakestLeaves(progress, syllabus, 3, { now });
    expect(weakest).toHaveLength(3);
    expect(weakest.map((item) => item.slug)).toEqual([leaves[0].slug, leaves[2].slug, leaves[3].slug]);
    expect(weakest[0]).toEqual({ slug: leaves[0].slug, score: expect.any(Number), state: "shaky" });
    expect(weakest[0].score).toBeGreaterThan(weakest[1].score);
    expect(weakest[1].score).toBeGreaterThan(weakest[2].score);
  });

  it("never includes a secure subtopic", () => {
    const all = weakestLeaves(progress, syllabus, 500, { now });
    expect(all.map((item) => item.slug)).not.toContain(leaves[1].slug);
    expect(all.every((item) => item.state !== "secure")).toBe(true);
  });

  it("handles a count of zero, a count larger than the syllabus and no practice at all", () => {
    expect(weakestLeaves(progress, syllabus, 0)).toEqual([]);
    expect(weakestLeaves(progress, syllabus, -2)).toEqual([]);
    expect(weakestLeaves(none, syllabus, 5).map((item) => item.slug)).toEqual(leaves.slice(0, 5).map((leaf) => leaf.slug));
  });

  it("works with only three arguments, as the plan screen calls it", () => {
    expect(weakestLeaves(progress, syllabus, 2).map((item) => item.slug)).toEqual([leaves[0].slug, leaves[2].slug]);
  });
});

describe("the gap finder works for physics as well as chemistry", () => {
  const physics = getStudySyllabus("physics", "cambridge", "igcse")!;
  const physicsLeaves = leavesOf(physics);
  it("ranks physics subtopics and reads physics practice", () => {
    const ranked = rankGaps(none, physics, { now });
    expect(ranked.length).toBeGreaterThan(10);
    expect(new Set(ranked.map((item) => item.state))).toEqual(new Set(["new"]));
    const first = ranked[0].leaf, id = first.concepts.find((concept) => (conceptMeta[concept as ConceptId]?.questions ?? 0) > 0)!;
    const progress: Progress = { concepts: { [id]: { solved: [], recent: [0, 0, 0, 0, 0], attempts: 5 } }, checks: {} };
    const weakest = weakestLeaves(progress, physics, 1, { now });
    expect(weakest[0].slug).toBe(first.slug);
    expect(weakest[0].state).toBe("shaky");
    expect(physicsLeaves.map((leaf) => leaf.slug)).toContain(weakest[0].slug);
  });
});
