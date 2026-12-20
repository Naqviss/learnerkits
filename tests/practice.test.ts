import { describe, expect, it } from "vitest";
import { emptyStructure, formula } from "@/lib/simulations/chemistry/builder";
import { challengeTarget, challenges, checkStructure, identify, knownMolecules, libraryGroups, missionChecklist, molarMass, molecule, nextMission, relax, sameMolecule } from "@/lib/simulations/chemistry/kit";
import {
  answerFor, balancingReactions, buildExam, decks, deckStats, isBalancedWith, isLowestTerms, makeExamQuestion, parseFormula, percentComposition, review, studyQueue, tallies, topics, MASTERED_BOX,
} from "@/lib/simulations/chemistry/practice";
import { libraryEntries, fromSmiles } from "@/lib/simulations/chemistry/library";
import { badges, bestStreak, currentStreak, dailyChallenge, dailyPoolSize, localDay, withDay, withExam } from "@/lib/app/progress";

// Seeded random source, so every run asks the same questions.
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe("everyday molecules", () => {
  const expected: Record<string, [string, number]> = {
    Caffeine: ["C8H10N4O2", 194.19], Aspirin: ["C9H8O4", 180.16], Paracetamol: ["C8H9NO2", 151.16], Ibuprofen: ["C13H18O2", 206.28],
    Nicotine: ["C10H14N2", 162.23], "Vitamin C": ["C6H8O6", 176.12], "Glucose (open chain)": ["C6H12O6", 180.16],
    "Citric acid": ["C6H8O7", 192.12], "Lactic acid": ["C3H6O3", 90.08], Adrenaline: ["C9H13NO3", 183.20],
  };
  it("have the right formula and molar mass, and are valence-complete and named", () => {
    for (const [name, [f, mass]] of Object.entries(expected)) {
      const s = molecule(name).structure;
      expect(formula(s), name).toBe(f);
      expect(molarMass(s)!, name).toBeCloseTo(mass, 1);
      expect(checkStructure(s).ok, name).toBe(true);
      expect(identify(s), name).toBe(name);
    }
  });
  it("carry a fact and sit in their own library group", () => {
    const group = libraryGroups.find((g) => g.group === "Everyday molecules")!;
    expect(group.molecules.map((m) => m.name).sort()).toEqual(Object.keys(expected).sort());
    for (const m of group.molecules) expect(m.fact?.length, m.name).toBeGreaterThan(40);
  });
  it("have tidy geometry: bonds 1–1.8 Å and no two unbonded atoms closer than 1.5 Å", () => {
    for (const m of knownMolecules.filter((x) => x.group === "Everyday molecules")) {
      const s = m.structure, at = (id: number) => s.atoms.find((a) => a.id === id)!.position;
      const dist = (p: number[], q: number[]) => Math.hypot(...p.map((v, i) => v - q[i]));
      for (const b of s.bonds) expect(dist(at(b.a), at(b.b)), m.name).toBeGreaterThan(1);
      for (const b of s.bonds) expect(dist(at(b.a), at(b.b)), m.name).toBeLessThan(1.8);
      const bonded = new Set(s.bonds.map((b) => `${Math.min(b.a, b.b)}-${Math.max(b.a, b.b)}`));
      for (const a of s.atoms) for (const c of s.atoms) if (a.id < c.id && !bonded.has(`${a.id}-${c.id}`)) expect(dist(a.position, c.position), m.name).toBeGreaterThan(1.5);
    }
  });
  it("every library group lists each known molecule exactly once", () => {
    const listed = libraryGroups.flatMap((g) => g.molecules.map((m) => m.key));
    expect(listed.sort()).toEqual(knownMolecules.map((m) => m.key).sort());
    expect(libraryGroups[0].group).toBe("Starters");
  });
  it("relax moves atoms but never changes which atoms are bonded", () => {
    const s = molecule("Caffeine").structure, moved = relax(s, 50);
    expect(sameMolecule(s, moved)).toBe(true);
    expect(moved.bonds).toEqual(s.bonds);
  });
  it("keeps the 60 original challenges first; everyday molecules stay library only", () => {
    expect(challenges.slice(0, 60).map((c) => c.id)).toContain("peroxide");
    expect(challenges.some((c) => c.target === "Caffeine")).toBe(false);
    expect(challenges.length).toBe(60 + libraryEntries.length);
  });
});

describe("missions", () => {
  it("the next mission is the first unsolved challenge in order", () => {
    expect(nextMission([])!.id).toBe(challenges[0].id);
    expect(nextMission([challenges[0].id])!.id).toBe(challenges[1].id);
    expect(nextMission(challenges.map((c) => c.id))).toBeNull();
  });
  it("the checklist starts unmet and is fully met by the target itself", () => {
    const acetone = challenges.find((c) => c.target === "Acetone")!, target = challengeTarget(acetone);
    expect(missionChecklist(target, emptyStructure).every((i) => !i.done)).toBe(true);
    expect(missionChecklist(target, target).every((i) => i.done)).toBe(true);
    expect(missionChecklist(target, target).find((i) => i.text === "Double bonds")).toMatchObject({ have: 1, need: 1 });
  });
  it("flags an element the molecule does not contain", () => {
    const water = challengeTarget(challenges.find((c) => c.id === "water")!);
    const items = missionChecklist(water, molecule("Hydrogen chloride").structure);
    expect(items.some((i) => /Remove Cl/.test(i.text) && !i.done)).toBe(true);
  });
});

describe("flashcards", () => {
  const deck = decks.find((d) => d.id === "symbols")!;
  it("has four decks with unique card ids", () => {
    expect(decks.map((d) => d.id)).toEqual(["symbols", "ions", "bonds", "shapes"]);
    const ids = decks.flatMap((d) => d.cards.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("moves a known card up and waits longer; a missed card drops to box 1 for tomorrow", () => {
    let book = review({}, "sym:H", true, 100);
    expect(book["sym:H"]).toEqual({ box: 1, due: 101 });
    book = review(book, "sym:H", true, 101);
    expect(book["sym:H"]).toEqual({ box: 2, due: 104 });
    book = review(book, "sym:H", false, 104);
    expect(book["sym:H"]).toEqual({ box: 1, due: 105 });
    for (let i = 0; i < 10; i++) book = review(book, "sym:He", true, 0);
    expect(book["sym:He"].box).toBe(5);
  });
  it("queues due cards first, then up to 10 new ones, and counts mastery", () => {
    const book = { "sym:He": { box: 2, due: 50 }, "sym:Li": { box: MASTERED_BOX, due: 90 } };
    const queue = studyQueue(deck, book, 60);
    expect(queue[0].id).toBe("sym:He");
    expect(queue.filter((c) => !(c.id in book))).toHaveLength(10);
    expect(queue.some((c) => c.id === "sym:Li")).toBe(false);
    expect(deckStats(deck, book, 60)).toMatchObject({ seen: 2, mastered: 1, due: 1 });
  });
});

describe("practice tests", () => {
  it("every question has its answer among unique options", () => {
    const random = seeded(7);
    for (const t of topics) for (let i = 0; i < 40; i++) {
      const q = makeExamQuestion(t.id, random);
      expect(q.options, q.prompt).toContain(q.answer);
      expect(new Set(q.options).size, q.prompt).toBe(q.options.length);
      expect(q.options.length, q.prompt).toBeGreaterThanOrEqual(2);
      expect(q.explain.length, q.prompt).toBeGreaterThan(10);
    }
  });
  it("builds a test of the requested length with no repeated question", () => {
    const exam = buildExam(["shapes", "ions", "mass"], 30, seeded(3));
    expect(exam).toHaveLength(30);
    expect(new Set(exam.map((q) => q.id)).size).toBe(30);
    expect(new Set(exam.map((q) => q.topic))).toEqual(new Set(["shapes", "ions", "mass"]));
  });
  it("keeps mistakes unique, newest first, and drops ones later answered right", () => {
    const q = (id: string) => ({ id, topic: "ions" as const, prompt: id, answer: "a", options: ["a", "b"], explain: "x" });
    let log = withExam({ history: [], mistakes: [] }, { day: 1, topics: [], score: 1, total: 3, seconds: 9, timed: false }, [q("a"), q("b")], ["c"]);
    log = withExam(log, { day: 2, topics: [], score: 1, total: 2, seconds: 9, timed: false }, [q("b")], ["a"]);
    expect(log.mistakes.map((m) => m.id)).toEqual(["b"]);
    expect(log.history).toHaveLength(2);
  });
});

describe("balancing game", () => {
  it("offers only equations that need balancing, and every textbook answer is balanced in lowest terms", () => {
    expect(balancingReactions.length).toBeGreaterThan(30);
    for (const r of balancingReactions) {
      expect(isBalancedWith(r, answerFor(r).map(() => 1)), r.id).toBe(false);
      expect(isBalancedWith(r, answerFor(r)), r.id).toBe(true);
      expect(isLowestTerms(answerFor(r)), r.id).toBe(true);
    }
  });
  it("counts atoms on each side and spots a doubled answer", () => {
    const methane = balancingReactions.find((r) => r.id === "methane")!;
    expect(tallies(methane, [1, 1, 1, 1]).find((t) => t.element === "O")).toEqual({ element: "O", left: 2, right: 3 });
    expect(isBalancedWith(methane, [2, 4, 2, 4])).toBe(true);
    expect(isLowestTerms([2, 4, 2, 4])).toBe(false);
  });
});

describe("molar mass calculator", () => {
  const mass = (f: string) => parseFormula(f).mass!;
  it("reads brackets, hydrates, subscripts and charges", () => {
    expect(mass("H2O")).toBeCloseTo(18.015, 2);
    expect(mass("H2SO4")).toBeCloseTo(98.07, 1);
    expect(mass("Ca(OH)2")).toBeCloseTo(74.09, 1);
    expect(mass("Al2(SO4)3")).toBeCloseTo(342.14, 1);
    expect(mass("CuSO4·5H2O")).toBeCloseTo(249.68, 1);
    expect(mass("C₆H₁₂O₆")).toBeCloseTo(180.16, 1);
    expect(parseFormula("NH4+").counts).toEqual({ N: 1, H: 4 });
    expect(parseFormula("SO4 2-").counts).toEqual({ S: 1, O: 4 });
    expect(parseFormula("SO₄²⁻").counts).toEqual({ S: 1, O: 4 });
    expect(parseFormula("[Fe(CN)6]3-").counts).toEqual({ Fe: 1, C: 6, N: 6 });
  });
  it("tells cobalt from carbon monoxide and rejects nonsense", () => {
    expect(parseFormula("Co").counts).toEqual({ Co: 1 });
    expect(parseFormula("CO").counts).toEqual({ C: 1, O: 1 });
    expect(() => parseFormula("h2o")).toThrow();
    expect(() => parseFormula("Ca(OH2")).toThrow();
    expect(() => parseFormula("Xx2")).toThrow();
    expect(() => parseFormula("")).toThrow();
  });
  it("gives percent composition that adds to 100", () => {
    const parts = percentComposition(parseFormula("H2O").counts);
    expect(parts[0].element).toBe("O");
    expect(parts[0].percent).toBeCloseTo(88.81, 1);
    expect(parts.reduce((s, p) => s + p.percent, 0)).toBeCloseTo(100, 6);
  });
});

describe("streaks, daily build and badges", () => {
  it("counts a streak that ends today or yesterday, and the best run", () => {
    expect(currentStreak([8, 9, 10], 10)).toBe(3);
    expect(currentStreak([8, 9, 10], 11)).toBe(3);
    expect(currentStreak([8, 9, 10], 12)).toBe(0);
    expect(currentStreak([], 5)).toBe(0);
    expect(bestStreak([1, 2, 3, 7, 8, 20, 21, 22, 23])).toBe(4);
    expect(withDay([3, 1], 2)).toEqual([1, 2, 3]);
    expect(withDay([1, 2], 2)).toEqual([1, 2]);
  });
  it("uses the local calendar day", () => {
    const noon = new Date(2026, 11, 21, 12).getTime(), late = new Date(2026, 11, 21, 23, 59).getTime();
    expect(localDay(noon)).toBe(localDay(late));
    expect(localDay(new Date(2026, 11, 22, 0, 1).getTime())).toBe(localDay(noon) + 1);
  });
  it("gives every small-molecule challenge once in each cycle", () => {
    const size = dailyPoolSize();
    const ids = Array.from({ length: size }, (_, i) => dailyChallenge(20000 + i).id);
    expect(new Set(ids).size).toBe(size);
    expect(size).toBeGreaterThan(150);
    expect(dailyChallenge(20000).id).toBe(dailyChallenge(20000 + size).id);
    for (const id of ids) expect(challengeTarget(challenges.find((c) => c.id === id)!).atoms.length).toBeLessThanOrEqual(18);
  });
  it("earns badges at their thresholds", () => {
    const none = badges({ solved: 0, saved: 0, best: 0, dailyBuilds: 0, shapesAnswered: 0, mastered: 0, symbolsMastered: 0, exams: [], balanced: 0 });
    expect(none.every((b) => !b.earned)).toBe(true);
    const some = badges({ solved: 10, saved: 5, best: 7, dailyBuilds: 0, shapesAnswered: 0, mastered: 0, symbolsMastered: 20, exams: [{ score: 9, total: 10 }, { score: 5, total: 5 }], balanced: 0 });
    const earned = some.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first-build", "builder-10", "collector", "streak-3", "streak-7", "symbols-20", "exam-90"]));
    expect(earned).not.toContain("builder-30");
    // A perfect 5-question test is too short to count for Top marks on its own.
    expect(badges({ solved: 0, saved: 0, best: 0, dailyBuilds: 0, shapesAnswered: 0, mastered: 0, symbolsMastered: 0, exams: [{ score: 5, total: 5 }], balanced: 0 }).find((b) => b.id === "exam-90")!.earned).toBe(false);
  });
});
