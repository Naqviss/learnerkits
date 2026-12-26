import { describe, expect, it } from "vitest";
import { conceptLoaders, type ConceptId } from "@/lib/content/concepts";
import { chemistrySyllabi, getStudySyllabus, leavesOf, physicsSyllabi, unitsOf } from "@/lib/content/syllabus";
import type { Concept, Question, Syllabus } from "@/lib/content/types";
import {
  addHistory, answerQuestion, assemblePaper, buildPaper, clampMinutes, clock, conceptPlan, deadlineOf, duration, emptyRecord, finishSitting, goTo, guideMinutes, historyLimit, isTimeUp, milestone,
  pastSitting, readRecord, remainingMs, resolveMinutes, scopeLabel, seededRandom, shortfallNote, startSitting, styleOf, summarise, toggleFlag,
  type PaperSetup, type PoolQuestion, type QuestionStyle, type Sitting,
} from "@/lib/study/paperPractice";

// ---------- small fixtures ----------

let counter = 0;
const make = (style: QuestionStyle, marks: number, extra: Partial<Question> = {}): Question => {
  const id = `q${++counter}`;
  const base = { id, q: `Question ${id}`, marks, difficulty: 2 as const, why: "Because.", paper: style, ...extra };
  return style === "mcq" && marks === 1
    ? { ...base, type: "mcq", options: ["a", "b", "c", "d"], answer: 0 } as Question
    : { ...base, type: "short", points: Array.from({ length: marks }, (_, i) => ({ text: `point ${i}` })), model: "Model." } as Question;
};
const concept = (id: string, questions: Question[]): Concept => ({ id, title: id, level: "igcse", summary: "", sections: [], mistakes: [], glossary: [], questions });

/** Three units of two lessons each; every lesson has mcq (1 mark), structured (2 and 3 marks) and one practical question. */
function fixture() {
  const concepts: Record<string, Concept> = {};
  const tree = ["a", "b", "c"].map((unit, u) => ({
    ref: String(u + 1), title: `Unit ${unit}`,
    children: [1, 2].map((n) => {
      const id = `${unit}${n}`;
      concepts[id] = concept(id, [
        make("mcq", 1), make("mcq", 1), make("mcq", 1), make("mcq", 1),
        make("structured", 2), make("structured", 3), make("structured", 3, { tier: "supplement" }),
        make("practical", 3),
      ]);
      return { ref: `${u + 1}.${n}`, title: `Lesson ${id}`, concepts: [id] };
    }),
  }));
  const syllabus = { id: "test", board: "x", level: "y", subject: "chemistry", title: "Test", code: "", version: "", status: "current", source: "", tree } as Syllabus;
  const load = async (id: string) => { if (!concepts[id]) throw new Error(`no ${id}`); return concepts[id]; };
  const pool: PoolQuestion[] = unitsOf(syllabus).flatMap((unit) => unit.leaves.flatMap((leaf) => leaf.concepts.flatMap((conceptId) => concepts[conceptId].questions.map((question) => ({ slot: { conceptId, unit: unit.slug, leaf: leaf.slug }, question })))));
  return { syllabus, concepts, load, pool };
}
const setup = (over: Partial<PaperSetup> = {}): PaperSetup => ({ kind: "mixed", units: [], marks: 20, timing: { mode: "guide" }, seed: 1, supplement: true, ...over });
const ids = (paper: { questions: { id: string }[] }) => paper.questions.map((question) => question.id);

describe("seeded random numbers", () => {
  it("repeat for the same seed and differ between seeds", () => {
    const a = seededRandom(42), b = seededRandom(42), c = seededRandom(43);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const value of first) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThan(1); }
  });
});

describe("which lessons to load", () => {
  const { syllabus } = fixture();
  it("is the same for the same seed", () => {
    expect(conceptPlan(syllabus, [], 7)).toEqual(conceptPlan(syllabus, [], 7));
  });
  it("deals one lesson from each unit before a second from any", () => {
    const plan = conceptPlan(syllabus, [], 3);
    expect(plan).toHaveLength(6);
    expect(new Set(plan.slice(0, 3).map((slot) => slot.unit)).size).toBe(3);
    expect(new Set(plan.slice(3).map((slot) => slot.unit)).size).toBe(3);
  });
  it("keeps to the chosen units", () => {
    const unitSlugs = unitsOf(syllabus).map((unit) => unit.slug);
    const plan = conceptPlan(syllabus, [unitSlugs[1]], 3);
    expect(plan.map((slot) => slot.unit)).toEqual([unitSlugs[1], unitSlugs[1]]);
  });
  it("leaves out subtopics the student cannot reach", () => {
    const plan = conceptPlan(syllabus, [], 3, (leaf) => leaf.index < 2);
    expect(plan.map((slot) => slot.conceptId).sort()).toEqual(["a1", "a2"]);
  });
  it("gives a lesson shared by two subtopics to the first", () => {
    const shared = { ...syllabus, tree: [{ title: "One", children: [{ title: "x", concepts: ["s"] }, { title: "y", concepts: ["s", "t"] }] }, { title: "Two", children: [{ title: "z", concepts: ["s"] }] }] } as Syllabus;
    const plan = conceptPlan(shared, [], 1);
    expect(plan.filter((slot) => slot.conceptId === "s")).toHaveLength(1);
    expect(plan.map((slot) => slot.conceptId).sort()).toEqual(["s", "t"]);
  });
});

describe("building a paper", () => {
  const { pool } = fixture();
  it("gives the same questions in the same order for the same seed, and a different set for other seeds", () => {
    const first = buildPaper(pool, setup({ seed: 5 }));
    expect(ids(buildPaper(pool, setup({ seed: 5 })))).toEqual(ids(first));
    const others = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => ids(buildPaper(pool, setup({ seed }))).join()));
    expect(others.size).toBeGreaterThan(3);
  });
  it("never repeats a question and never goes over the marks asked for", () => {
    for (const marks of [20, 40, 60]) for (let seed = 1; seed <= 12; seed++) for (const kind of ["mcq", "structured", "practical", "mixed"] as const) {
      const paper = buildPaper(pool, setup({ kind, marks, seed }));
      expect(new Set(ids(paper)).size).toBe(paper.questions.length);
      expect(paper.marks).toBeLessThanOrEqual(marks);
      expect(paper.marks).toBe(paper.questions.reduce((sum, question) => sum + question.marks, 0));
    }
  });
  it("reaches the marks asked for when the pool allows it", () => {
    for (let seed = 1; seed <= 12; seed++) {
      expect(buildPaper(pool, setup({ kind: "mcq", marks: 20, seed })).marks).toBe(20);
      expect(buildPaper(pool, setup({ kind: "structured", marks: 40, seed })).marks).toBe(40);
      expect(buildPaper(pool, setup({ kind: "mixed", marks: 60, seed })).marks).toBe(60);
    }
  });
  it("keeps to the chosen paper style", () => {
    const style = new Map(pool.map(({ question }) => [question.id, styleOf(question)]));
    for (const kind of ["mcq", "structured", "practical"] as const) {
      const paper = buildPaper(pool, setup({ kind, marks: 20, seed: 9 }));
      expect(paper.questions.length).toBeGreaterThan(0);
      expect(paper.questions.every((question) => style.get(question.id) === kind), kind).toBe(true);
    }
  });
  it("shares a mixed paper between the styles and orders it multiple choice, structured, practical", () => {
    const style = new Map(pool.map(({ question }) => [question.id, styleOf(question)]));
    const paper = buildPaper(pool, setup({ kind: "mixed", marks: 40, seed: 4 }));
    const order = paper.questions.map((question) => style.get(question.id)!);
    expect(new Set(order)).toEqual(new Set(["mcq", "structured", "practical"]));
    const rank = { mcq: 0, structured: 1, practical: 2 };
    expect(order.map((item) => rank[item])).toEqual([...order.map((item) => rank[item])].sort((a, b) => a - b));
  });
  it("leaves out Supplement questions when asked, and can include them otherwise", () => {
    const supplement = new Set(pool.filter(({ question }) => question.tier === "supplement").map(({ question }) => question.id));
    for (let seed = 1; seed <= 15; seed++) expect(ids(buildPaper(pool, setup({ kind: "structured", marks: 40, seed, supplement: false }))).some((id) => supplement.has(id))).toBe(false);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((seed) => ids(buildPaper(pool, setup({ kind: "structured", marks: 20, seed, supplement: true }))).some((id) => supplement.has(id)))).toBe(true);
  });
  it("spreads the marks evenly over the units, and over the lessons inside each", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const paper = buildPaper(pool, setup({ kind: "mixed", marks: 40, seed }));
      const byUnit = new Map<string, number>(), byLesson = new Map<string, number>();
      for (const question of paper.questions) { byUnit.set(question.unit, (byUnit.get(question.unit) ?? 0) + question.marks); byLesson.set(question.concept, (byLesson.get(question.concept) ?? 0) + 1); }
      expect(byUnit.size).toBe(3);
      const marks = [...byUnit.values()];
      expect(Math.max(...marks) - Math.min(...marks)).toBeLessThanOrEqual(3);
      expect(byLesson.size).toBe(6);
    }
  });
  it("covers as many units as the size allows for a small paper", () => {
    const paper = buildPaper(pool, setup({ kind: "structured", marks: 20, seed: 2 }));
    expect(new Set(paper.questions.map((question) => question.unit)).size).toBe(3);
  });
  it("falls short, rather than going over, when no set of questions adds up to the size asked for", () => {
    const threes: PoolQuestion[] = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ slot: { conceptId: "c", unit: "u", leaf: "l" }, question: make("structured", 3, { id: `t${n}` }) }));
    const paper = buildPaper(threes, setup({ kind: "structured", marks: 20 }));
    expect(paper.marks).toBe(18);
    expect(paper.questions).toHaveLength(6);
    // All the structured questions in the fixture add up to 48 marks, so a 60-mark paper is the whole 48.
    expect(buildPaper(pool, setup({ kind: "structured", marks: 60, seed: 3 })).marks).toBe(48);
  });
  it("does not paint itself into a corner: it reaches the exact size whenever some set of questions does", () => {
    // Eight 3-mark and eight 2-mark questions (40 marks in all). Taking 3s greedily could leave 1 mark that nothing can fill, so the draw must plan ahead.
    const odd: PoolQuestion[] = [...Array(8).fill(3), ...Array(8).fill(2)].map((marks, n) => ({ slot: { conceptId: `c${n % 4}`, unit: `u${n % 2}`, leaf: "l" }, question: make("structured", marks, { id: `o${n}` }) }));
    for (let seed = 1; seed <= 40; seed++) for (const marks of [20, 30, 37, 40]) {
      const paper = buildPaper(odd, setup({ kind: "structured", marks, seed }));
      expect(paper.marks, `seed ${seed}, ${marks} marks`).toBe(marks);
    }
    // 39 would mean leaving out a 1-mark question, and there is none: the nearest total below is 38. Beyond the 40 marks that exist, the paper is all 40.
    expect(buildPaper(odd, setup({ kind: "structured", marks: 39, seed: 1 })).marks).toBe(38);
    expect(buildPaper(odd, setup({ kind: "structured", marks: 41, seed: 1 })).marks).toBe(40);
  });
  it("returns an empty paper from an empty pool or when nothing matches", () => {
    expect(buildPaper([], setup())).toEqual({ questions: [], marks: 0 });
    const onlyMcq = pool.filter(({ question }) => styleOf(question) === "mcq");
    expect(buildPaper(onlyMcq, setup({ kind: "practical" })).questions).toEqual([]);
  });
  it("records the unit and subtopic of every question so results can be broken down", () => {
    const paper = buildPaper(pool, setup({ seed: 3 }));
    const byId = new Map(pool.map((item) => [item.question.id, item]));
    for (const question of paper.questions) {
      const source = byId.get(question.id)!;
      expect([question.concept, question.unit, question.leaf, question.marks]).toEqual([source.slot.conceptId, source.slot.unit, source.slot.leaf, source.question.marks]);
    }
  });
});

describe("assembling a paper from lesson files", () => {
  it("loads only a few lessons for a small paper and builds from them", async () => {
    const { syllabus, load } = fixture();
    const loaded: string[] = [];
    // Each lesson holds 4 multiple choice, 3 structured and 1 practical question, so four lessons are plenty for 20 mixed marks.
    const paper = await assemblePaper({ syllabus, setup: setup({ marks: 20, kind: "mixed" }), load: async (id) => { loaded.push(id); return load(id); } });
    expect(paper.marks).toBe(20);
    expect(loaded).toHaveLength(4);
    expect(new Set(loaded).size).toBe(4);
    expect(paper.loaded).toBe(4);
    expect(paper.searchedAll).toBe(false);
  });
  it("loads more lessons while the paper falls short, fetching each lesson only once", async () => {
    const { syllabus, load } = fixture();
    const loaded: string[] = [];
    // Four lessons hold 16 multiple choice marks, short of the 18 that counts as close enough to 20, so two more are fetched.
    const paper = await assemblePaper({ syllabus, setup: setup({ marks: 20, kind: "mcq" }), load: async (id) => { loaded.push(id); return load(id); } });
    expect(paper.marks).toBe(20);
    expect(paper.loaded).toBe(6);
    expect(loaded).toHaveLength(6);
    expect(new Set(loaded).size).toBe(6);
  });
  it("says when it has looked at every lesson and still fell short", async () => {
    const { syllabus, load } = fixture();
    const loaded: string[] = [];
    const paper = await assemblePaper({ syllabus, setup: setup({ marks: 60, kind: "practical" }), load: async (id) => { loaded.push(id); return load(id); } });
    // Six lessons, one 3-mark practical question each: 18 marks at most.
    expect(paper.marks).toBe(18);
    expect(paper.searchedAll).toBe(true);
    expect(new Set(loaded).size).toBe(6);
    expect(loaded).toHaveLength(6);
  });
  it("gives the same paper twice for the same seed", async () => {
    const { syllabus, load } = fixture();
    const a = await assemblePaper({ syllabus, setup: setup({ seed: 11 }), load });
    const b = await assemblePaper({ syllabus, setup: setup({ seed: 11 }), load });
    expect(b).toEqual(a);
  });
  it("returns an empty paper, loading nothing, when no lesson can be reached", async () => {
    const { syllabus } = fixture();
    let calls = 0;
    const paper = await assemblePaper({ syllabus, setup: setup(), load: async () => { calls++; throw new Error("no"); }, reachable: () => false });
    expect(paper).toEqual({ questions: [], marks: 0, loaded: 0, searchedAll: true });
    expect(calls).toBe(0);
  });
  it("fails when a lesson cannot be loaded", async () => {
    const { syllabus } = fixture();
    await expect(assemblePaper({ syllabus, setup: setup(), load: async () => { throw new Error("offline"); } })).rejects.toThrow("offline");
  });
});

describe("saying when a paper is shorter than asked for", () => {
  it("says nothing when the paper holds every mark asked for", () => {
    expect(shortfallNote({ kind: "mixed", marks: 20 }, { marks: 20, searchedAll: false })).toBeUndefined();
  });
  it("explains a near miss as the questions not adding up", () => {
    expect(shortfallNote({ kind: "structured", marks: 40 }, { marks: 38, searchedAll: false })).toBe("This paper has 38 marks, not 40: the questions available do not add up to exactly 40.");
  });
  it("blames the units when every lesson was searched, and the search when it was not", () => {
    expect(shortfallNote({ kind: "practical", marks: 20 }, { marks: 9, searchedAll: true })).toBe("This paper has 9 marks, fewer than the 20 you asked for. The units you chose do not have enough practical-skills questions to fill it.");
    expect(shortfallNote({ kind: "mcq", marks: 60 }, { marks: 30, searchedAll: false })).toMatch(/We could not find enough multiple-choice questions in the lessons we looked through\.$/);
  });
});

describe("timing", () => {
  it("guides at about a minute a mark, lets the student choose, or leaves the paper untimed", () => {
    expect(guideMinutes(40)).toBe(40);
    expect(guideMinutes(0)).toBe(1);
    expect(resolveMinutes({ mode: "guide" }, 38)).toBe(38);
    expect(resolveMinutes({ mode: "custom", minutes: 25 }, 38)).toBe(25);
    expect(resolveMinutes({ mode: "custom", minutes: 9999 }, 38)).toBe(300);
    expect(resolveMinutes({ mode: "custom", minutes: -4 }, 38)).toBe(1);
    expect(resolveMinutes({ mode: "untimed" }, 38)).toBeNull();
    expect(clampMinutes(Number.NaN)).toBe(1);
  });
  const sitting = (over: Partial<Sitting> = {}): Sitting => ({ ...startSitting(setup(), { questions: [], marks: 0 }, 1_000_000), ...over });
  it("works the countdown out from timestamps, so a reload loses no time", () => {
    const s = sitting({ minutes: 10, startedAt: 1_000_000 });
    expect(deadlineOf(s)).toBe(1_600_000);
    expect(remainingMs(s, 1_000_000)).toBe(600_000);
    expect(remainingMs(s, 1_250_000)).toBe(350_000);
    // The page was closed for twenty minutes: the clock is simply at zero.
    expect(remainingMs(s, 2_200_000)).toBe(0);
    expect(isTimeUp(s, 1_599_999)).toBe(false);
    expect(isTimeUp(s, 1_600_000)).toBe(true);
  });
  it("has no deadline when untimed", () => {
    const s = sitting({ minutes: null });
    expect(deadlineOf(s)).toBeNull();
    expect(remainingMs(s, 9e12)).toBeNull();
    expect(isTimeUp(s, 9e12)).toBe(false);
  });
  it("stamps a paper finished after time ran out with the moment the clock reached zero", () => {
    const s = sitting({ minutes: 10, startedAt: 1_000_000 });
    expect(finishSitting(s, 1_300_000).finishedAt).toBe(1_300_000);
    expect(finishSitting(s, 5_000_000).finishedAt).toBe(1_600_000);
    const done = finishSitting(s, 1_300_000);
    expect(finishSitting(done, 5_000_000).finishedAt).toBe(1_300_000);
    expect(isTimeUp(done, 5_000_000)).toBe(false);
  });
  it("formats the clock and the time used", () => {
    expect(clock(600_000)).toBe("10:00");
    expect(clock(599_100)).toBe("10:00");
    expect(clock(3_725_000)).toBe("1:02:05");
    expect(clock(-5)).toBe("00:00");
    expect(duration(40)).toBe("40 s");
    expect(duration(1634)).toBe("27 min 14 s");
    expect(duration(3900)).toBe("1 h 05 min");
    expect(milestone(null)).toBe("");
    expect(milestone(700_000)).toBe("");
    expect(milestone(600_000)).toBe("Ten minutes left.");
    expect(milestone(250_000)).toBe("Five minutes left.");
    expect(milestone(30_000)).toBe("One minute left.");
    expect(milestone(0)).toBe("Time is up.");
  });
});

describe("a sitting", () => {
  const { pool, syllabus } = fixture();
  const built = buildPaper(pool, setup({ kind: "mixed", marks: 20, seed: 6 }));
  const fresh = () => startSitting(setup({ kind: "mixed", marks: 20, seed: 6, timing: { mode: "custom", minutes: 15 } }), built, 5_000_000);

  it("starts with the paper's questions, no answers, and a fixed deadline", () => {
    const s = fresh();
    expect(s.questions).toEqual(built.questions);
    expect(s.answers).toEqual({});
    expect(s.minutes).toBe(15);
    expect(s.finishedAt).toBeNull();
    expect(startSitting(setup({ timing: { mode: "guide" } }), built, 1).minutes).toBe(built.marks);
    expect(startSitting(setup({ timing: { mode: "untimed" } }), built, 1).minutes).toBeNull();
  });
  it("keeps the first answer to a question and ignores questions that are not in the paper", () => {
    let s = fresh();
    const first = s.questions[0];
    s = answerQuestion(s, first.id, { score: 1, max: first.marks }, 5_000_100);
    expect(s.answers[first.id]).toEqual({ score: 1, max: first.marks, at: 5_000_100 });
    expect(answerQuestion(s, first.id, { score: 0, max: first.marks }, 5_000_200).answers[first.id].score).toBe(1);
    expect(answerQuestion(s, "nope", { score: 1, max: 1 }, 5_000_300)).toBe(s);
  });
  it("accepts no answers or flags once the paper is finished", () => {
    const done = finishSitting(fresh(), 5_000_500);
    expect(answerQuestion(done, done.questions[0].id, { score: 1, max: 1 }, 5_000_600)).toBe(done);
    expect(toggleFlag(done, done.questions[0].id)).toBe(done);
  });
  it("flags and unflags a question, and keeps the position inside the paper", () => {
    let s = fresh();
    const id = s.questions[2].id;
    s = toggleFlag(s, id);
    expect(s.flagged).toEqual([id]);
    expect(toggleFlag(s, id).flagged).toEqual([]);
    expect(goTo(s, 3).current).toBe(3);
    expect(goTo(s, -4).current).toBe(0);
    expect(goTo(s, 999).current).toBe(s.questions.length - 1);
  });
  it("adds up marks, percentage, a per-unit breakdown, lost questions and subtopics to revise", () => {
    let s = fresh();
    const total = s.questions.reduce((sum, question) => sum + question.marks, 0);
    // Full marks on the first question, half on the second (rounded down), nothing on the third, and the rest left blank.
    const [a, b, c] = s.questions;
    s = answerQuestion(s, a.id, { score: a.marks, max: a.marks }, 5_000_100);
    s = answerQuestion(s, b.id, { score: Math.floor(b.marks / 2), max: b.marks }, 5_000_200);
    s = answerQuestion(s, c.id, { score: 0, max: c.marks }, 5_000_300);
    s = toggleFlag(s, c.id);
    s = finishSitting(s, 5_000_000 + 400_000);
    const summary = summarise(s);
    expect(summary.available).toBe(total);
    expect(summary.earned).toBe(a.marks + Math.floor(b.marks / 2));
    expect(summary.percent).toBe(Math.round((summary.earned / total) * 100));
    expect(summary.answered).toBe(3);
    expect(summary.unanswered).toBe(s.questions.length - 3);
    expect(summary.flagged).toBe(1);
    expect(summary.seconds).toBe(400);
    expect(summary.byUnit.reduce((sum, unit) => sum + unit.earned, 0)).toBe(summary.earned);
    expect(summary.byUnit.reduce((sum, unit) => sum + unit.available, 0)).toBe(total);
    expect(summary.byUnit.reduce((sum, unit) => sum + unit.questions, 0)).toBe(s.questions.length);
    // Every question below full marks is listed, in paper order, with the marks lost; blanks are marked as not answered.
    expect(summary.lost.every((item) => item.lost === item.question.marks - item.earned && item.lost > 0)).toBe(true);
    expect(summary.lost.map((item) => item.number)).toEqual([...summary.lost.map((item) => item.number)].sort((x, y) => x - y));
    expect(summary.lost.find((item) => item.question.id === a.id)).toBeUndefined();
    expect(summary.lost.find((item) => item.question.id === c.id)).toMatchObject({ answered: true, earned: 0 });
    expect(summary.lost.filter((item) => !item.answered)).toHaveLength(s.questions.length - 3);
    expect(summary.revise.reduce((sum, item) => sum + item.lost, 0)).toBe(total - summary.earned);
    const lostMarks = summary.revise.map((item) => item.lost);
    expect(lostMarks).toEqual([...lostMarks].sort((x, y) => y - x));
  });
  it("scores a paper with nothing answered as zero rather than dividing by nothing", () => {
    const empty = { ...fresh(), questions: [] };
    expect(summarise(finishSitting(empty, 5_000_001))).toMatchObject({ earned: 0, available: 0, percent: 0 });
    expect(summarise(finishSitting(fresh(), 5_000_001)).earned).toBe(0);
  });
  it("never lets one answer score above the question's marks", () => {
    let s = fresh();
    const first = s.questions[0];
    s = answerQuestion(s, first.id, { score: 99, max: 99 }, 5_000_100);
    expect(summarise(s).earned).toBe(first.marks);
  });
  it("turns a finished sitting into a history entry and keeps the newest twenty", () => {
    const done = finishSitting(fresh(), 5_300_000);
    const entry = pastSitting(done, "Whole syllabus");
    expect(entry).toMatchObject({ id: done.id, at: 5_300_000, scope: "Whole syllabus", earned: 0, seconds: 300, minutes: 15, questions: done.questions.length });
    expect(entry.setup).toEqual(done.setup);
    let history = addHistory([], entry);
    expect(addHistory(history, entry)).toHaveLength(1);
    for (let n = 0; n < 30; n++) history = addHistory(history, { ...entry, id: `h${n}` });
    expect(history).toHaveLength(historyLimit);
    expect(history[0].id).toBe("h29");
  });
  it("describes the scope in words", () => {
    const units = unitsOf(syllabus);
    expect(scopeLabel({ units: [] }, syllabus)).toBe("Whole syllabus");
    expect(scopeLabel({ units: units.map((unit) => unit.slug) }, syllabus)).toBe("Whole syllabus");
    expect(scopeLabel({ units: [units[1].slug] }, syllabus)).toBe("Unit b");
    expect(scopeLabel({ units: [units[0].slug, units[2].slug] }, syllabus)).toBe("Unit a and Unit c");
    const wide = { ...syllabus, tree: [...syllabus.tree, { ref: "4", title: "Unit d", children: [{ title: "d", concepts: ["d1"] }] }] } as Syllabus;
    const wideUnits = unitsOf(wide);
    expect(scopeLabel({ units: wideUnits.slice(0, 3).map((unit) => unit.slug) }, wide)).toBe("3 units: 1, 2 and 3");
  });
  it("reads a stored record safely", () => {
    expect(readRecord(null)).toEqual(emptyRecord);
    expect(readRecord("junk")).toEqual(emptyRecord);
    expect(readRecord({ active: { id: 1 }, history: "x" })).toEqual(emptyRecord);
    const s = fresh();
    expect(readRecord({ active: s, history: [pastSitting(finishSitting(s, 5_100_000), "Whole syllabus"), { id: 3 }] })).toMatchObject({ active: { id: s.id }, history: [{ id: s.id }] });
    expect(readRecord(JSON.parse(JSON.stringify({ active: s, history: [] }))).active).toEqual(s);
  });
});

describe("with the real Chemistry course", () => {
  const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
  const load = (id: string) => conceptLoaders[id as ConceptId]();
  it("builds a replayable 40-mark mixed paper from a handful of lesson files", async () => {
    const loaded = new Set<string>();
    const tracked = (id: string) => { loaded.add(id); return load(id); };
    const options = { syllabus, setup: setup({ kind: "mixed", marks: 40, seed: 20260101, supplement: true }), load: tracked };
    const paper = await assemblePaper(options);
    expect(paper.marks).toBeGreaterThanOrEqual(36);
    expect(paper.marks).toBeLessThanOrEqual(40);
    expect(loaded.size).toBeLessThanOrEqual(28);
    expect(loaded.size).toBeLessThan(leavesOf(syllabus).length);
    expect(new Set(ids(paper)).size).toBe(paper.questions.length);
    expect(new Set(paper.questions.map((question) => question.unit)).size).toBeGreaterThanOrEqual(5);
    expect(await assemblePaper(options)).toEqual(paper);
    // Every question in the paper exists in the lesson it points to, with the marks saved.
    for (const question of paper.questions) {
      const found = (await load(question.concept)).questions.find((item) => item.id === question.id);
      expect(found?.marks, question.id).toBe(question.marks);
    }
  });
  it("leaves out Supplement questions on Core only and keeps to one unit when asked", async () => {
    const unit = unitsOf(syllabus)[2];
    const paper = await assemblePaper({ syllabus, setup: setup({ kind: "structured", marks: 20, seed: 5, units: [unit.slug], supplement: false }), load });
    expect(paper.marks).toBeGreaterThanOrEqual(18);
    for (const question of paper.questions) {
      expect(question.unit).toBe(unit.slug);
      const found = (await load(question.concept)).questions.find((item) => item.id === question.id)!;
      expect(found.tier).not.toBe("supplement");
      expect(styleOf(found)).toBe("structured");
    }
  });
  it("makes a paper only from the subtopics the student can open", async () => {
    const open = leavesOf(syllabus).filter((leaf) => leaf.index < 2);
    const allowed = new Set(open.flatMap((leaf) => leaf.concepts));
    const paper = await assemblePaper({ syllabus, setup: setup({ kind: "mcq", marks: 20, seed: 8 }), load, reachable: (leaf) => leaf.index < 2 });
    expect(paper.questions.length).toBeGreaterThan(0);
    expect(paper.questions.every((question) => allowed.has(question.concept))).toBe(true);
  });
  it("builds a paper for every current Chemistry and Physics course, from a limited number of lessons", async () => {
    const courses = [...chemistrySyllabi, ...physicsSyllabi].filter((item) => item.status === "current");
    expect(courses.length).toBeGreaterThanOrEqual(16);
    for (const course of courses) {
      for (const kind of ["mcq", "structured", "mixed"] as const) {
        let loaded = 0;
        const paper = await assemblePaper({ syllabus: course, setup: setup({ kind, marks: 20, seed: 77 }), load: (id) => { loaded++; return load(id); } });
        const label = `${course.id} ${kind}`;
        expect(paper.marks, label).toBeGreaterThanOrEqual(18);
        expect(paper.marks, label).toBeLessThanOrEqual(20);
        expect(loaded, label).toBeLessThanOrEqual(28);
        expect(new Set(ids(paper)).size, label).toBe(paper.questions.length);
      }
    }
  });
  it("builds a Physics practical-skills paper, shorter than asked when the course has few such questions", async () => {
    const physics = getStudySyllabus("physics", "cambridge", "igcse")!;
    const paper = await assemblePaper({ syllabus: physics, setup: setup({ kind: "practical", marks: 20, seed: 3 }), load });
    expect(paper.marks).toBeGreaterThan(0);
    expect(paper.marks).toBeLessThanOrEqual(20);
    for (const question of paper.questions) expect(styleOf((await load(question.concept)).questions.find((item) => item.id === question.id)!)).toBe("practical");
  });
  it("makes a Physics paper that leaves out Supplement questions on Core only", async () => {
    const physics = getStudySyllabus("physics", "cambridge", "igcse")!;
    for (const seed of [1, 2, 3]) {
      const paper = await assemblePaper({ syllabus: physics, setup: setup({ kind: "mixed", marks: 40, seed, supplement: false }), load });
      expect(paper.marks).toBeGreaterThanOrEqual(36);
      for (const question of paper.questions) expect((await load(question.concept)).questions.find((item) => item.id === question.id)!.tier).not.toBe("supplement");
    }
  });
});
