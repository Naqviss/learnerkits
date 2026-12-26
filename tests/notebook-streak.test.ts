import { expect, it } from "vitest";
import { notebookStreak, type Measurement } from "../lib/app/notebook";

const day = (n: number) => new Date(2026, 11, n, 12);
const trial = (n: number): Measurement => ({ id: String(n), title: "Trial", at: day(n).toISOString(), conditions: "", observation: "" });

it("counts consecutive local days across simulations and keeps yesterday's streak active", () => {
  const missions = { gravity: { predict: { completed: true, completedAt: day(18).toISOString(), updated: day(21).toISOString(), evidence: "" } } };
  const trials = { orbit: [trial(17), trial(19), trial(19)] };
  expect(notebookStreak(missions, trials, day(20))).toBe(3);
  expect(notebookStreak(missions, trials, day(21))).toBe(0);
});

it("uses dates from legacy completed missions and ignores drafts", () => {
  const missions = { orbit: {
    predict: { completed: true, updated: day(20).toISOString(), evidence: "" },
    compare: { completed: false, updated: day(19).toISOString(), evidence: "Draft" },
  } };
  expect(notebookStreak(missions, {}, day(20))).toBe(1);
});
