import { describe, expect, it } from "vitest";
import { getStudySyllabus, leavesOf, unitsOf } from "@/lib/content/syllabus";
import type { Progress } from "@/lib/content/progress";
import { cleanChecklist, compareWithPractice, emptyChecklist, filterUnits, setRating, storeName, summarise, toggleRating, type ChecklistRecord } from "@/lib/study/checklist";
import { leafGap } from "@/lib/study/gaps";

const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
const units = unitsOf(syllabus), leaves = leavesOf(syllabus);
const now = new Date(2026, 11, 26, 12).getTime();
const outcomes = (right: number, wrong: number) => [...Array(right).fill(1), ...Array(wrong).fill(0)] as number[];
const practised = (leafIndex: number, right: number, wrong: number, check?: number): Progress => {
  const leaf = leaves[leafIndex], id = leaf.concepts[0], list = outcomes(right, wrong);
  return {
    concepts: { [id]: { solved: Array.from({ length: right }, (_, i) => `q${i}`), recent: list.slice(-10), attempts: list.length } },
    checks: check === undefined ? {} : { [`${syllabus.id}:${leaf.slug}`]: { best: check, last: check, attempts: 1 } },
  };
};
const gapOf = (progress: Progress, leafIndex: number) => leafGap(progress, syllabus, leaves[leafIndex], { now });

describe("syllabus checklist store", () => {
  it("is saved per syllabus under its own name, with a small versioned shape", () => {
    expect(storeName("cambridge-igcse-0620")).toBe("checklist:cambridge-igcse-0620");
    expect(storeName("pearson-gcse-1ch0")).not.toBe(storeName("cambridge-igcse-0620"));
    const record = setRating(emptyChecklist, "1-1-solids-liquids-and-gases", "amber");
    expect(JSON.parse(JSON.stringify(record))).toEqual({ version: 1, ratings: { "1-1-solids-liquids-and-gases": "amber" } });
    expect(cleanChecklist(JSON.parse(JSON.stringify(record)))).toEqual(record);
  });

  it("starts empty and never changes the shared empty record", () => {
    setRating(emptyChecklist, "a", "red");
    expect(emptyChecklist).toEqual({ version: 1, ratings: {} });
  });

  it("repairs damaged saved data instead of trusting it", () => {
    expect(cleanChecklist(null)).toEqual(emptyChecklist);
    expect(cleanChecklist("red")).toEqual(emptyChecklist);
    expect(cleanChecklist({ ratings: "red" })).toEqual(emptyChecklist);
    expect(cleanChecklist({ ratings: { good: "green", bad: "purple", "Not A Slug": "red", "": "red", also: 3 } })).toEqual({ version: 1, ratings: { good: "green" } });
    expect(cleanChecklist(JSON.parse('{"ratings":{"__proto__":"red","ok":"red"}}')).ratings).toEqual({ ok: "red" });
  });
});

describe("rating subtopics", () => {
  it("sets, changes and clears a rating without changing the record it was given", () => {
    const one = setRating(emptyChecklist, "a", "red");
    const two = setRating(one, "a", "green");
    expect(one.ratings).toEqual({ a: "red" });
    expect(two.ratings).toEqual({ a: "green" });
    expect(setRating(two, "a", null).ratings).toEqual({});
  });

  it("clears a rating when the same button is pressed again", () => {
    const rated = toggleRating(emptyChecklist, "a", "amber");
    expect(rated.ratings.a).toBe("amber");
    expect(toggleRating(rated, "a", "amber").ratings).toEqual({});
    expect(toggleRating(rated, "a", "red").ratings.a).toBe("red");
  });

  it("counts every subtopic once and ignores ratings for subtopics that are no longer in the syllabus", () => {
    const record: ChecklistRecord = { version: 1, ratings: { [leaves[0].slug]: "green", [leaves[1].slug]: "green", [leaves[2].slug]: "amber", [leaves[3].slug]: "red", "gone-from-syllabus": "red" } };
    expect(summarise(leaves, record)).toEqual({ red: 1, amber: 1, green: 2, unrated: leaves.length - 4, total: leaves.length });
    const none = summarise(leaves, emptyChecklist);
    expect(none).toEqual({ red: 0, amber: 0, green: 0, unrated: leaves.length, total: leaves.length });
  });
});

describe("filtering the checklist", () => {
  const record: ChecklistRecord = { version: 1, ratings: { [leaves[0].slug]: "red", [leaves[1].slug]: "amber", [leaves[2].slug]: "green" } };
  it("shows everything, or only red and amber, or only what is not rated", () => {
    expect(filterUnits(units, record, "all").flatMap((unit) => unit.leaves)).toHaveLength(leaves.length);
    expect(filterUnits(units, record, "attention").flatMap((unit) => unit.leaves.map((leaf) => leaf.slug))).toEqual([leaves[0].slug, leaves[1].slug]);
    const unrated = filterUnits(units, record, "unrated").flatMap((unit) => unit.leaves.map((leaf) => leaf.slug));
    expect(unrated).toHaveLength(leaves.length - 3);
    expect(unrated).not.toContain(leaves[0].slug);
  });
  it("drops units that have nothing left to show and keeps syllabus order", () => {
    const shown = filterUnits(units, record, "attention");
    expect(shown.length).toBeLessThan(units.length);
    expect(shown.every((unit) => unit.leaves.length > 0)).toBe(true);
    expect(filterUnits(units, emptyChecklist, "attention")).toEqual([]);
  });
});

describe("comparing a rating with practice", () => {
  it("warns when green meets failing answers, and names the lower of the two figures", () => {
    const hint = compareWithPractice("green", gapOf(practised(0, 2, 8), 0));
    expect(hint?.kind).toBe("overconfident");
    expect(hint?.text).toMatch(/rated this green/);
    expect(hint?.text).toMatch(/20% right/);
    const withCheck = compareWithPractice("green", gapOf(practised(0, 5, 5, 30), 0));
    expect(withCheck?.text).toMatch(/last topic check was 30%/);
  });

  it("encourages when red meets strong answers", () => {
    const hint = compareWithPractice("red", gapOf(practised(0, 9, 1), 0));
    expect(hint?.kind).toBe("underconfident");
    expect(hint?.text).toMatch(/90% right/);
    expect(hint?.text).toMatch(/know more than you think/);
  });

  it("says nothing when the rating and the practice agree, or when there is too little practice to tell", () => {
    expect(compareWithPractice("green", gapOf(practised(0, 9, 1), 0))).toBeNull();
    expect(compareWithPractice("red", gapOf(practised(0, 2, 8), 0))).toBeNull();
    expect(compareWithPractice("amber", gapOf(practised(0, 2, 8), 0))).toBeNull();
    expect(compareWithPractice("amber", gapOf(practised(0, 9, 1), 0))).toBeNull();
    expect(compareWithPractice("green", gapOf(practised(0, 1, 1), 0))).toBeNull();
    expect(compareWithPractice("red", gapOf(practised(0, 6, 4), 0))).toBeNull();
    expect(compareWithPractice("green", gapOf({ concepts: {}, checks: {} }, 0))).toBeNull();
    expect(compareWithPractice(undefined, gapOf(practised(0, 2, 8), 0))).toBeNull();
    expect(compareWithPractice("green", undefined)).toBeNull();
  });
});
