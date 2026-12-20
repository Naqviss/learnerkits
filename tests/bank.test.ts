import { describe, expect, it } from "vitest";
import { bankItems, bankSize, type BankTopic } from "@/lib/simulations/chemistry/bank";
import { buildExam, makeExamQuestion, topics } from "@/lib/simulations/chemistry/practice";
import { makeQuestion, quizPool, ROUND_LENGTH } from "@/lib/simulations/chemistry/quiz";

const bankTopics: BankTopic[] = ["formulas", "families", "states", "periodic", "coefficients"];
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe("question banks", () => {
  it("offers more than 1,200 distinct new questions with unique ids", () => {
    expect(bankSize()).toBeGreaterThan(1200);
    for (const t of bankTopics) {
      const items = bankItems(t);
      expect(items.length, t).toBeGreaterThanOrEqual(80);
      expect(new Set(items.map((i) => i.id)).size, t).toBe(items.length);
    }
  });
  it("every question has its answer, at least two options and no placeholder text", () => {
    for (const t of bankTopics) for (const i of bankItems(t)) {
      expect(i.pool.filter((p) => p !== i.answer).length, i.id).toBeGreaterThanOrEqual(1);
      expect(i.prompt, i.id).not.toMatch(/undefined|NaN/);
      expect(i.explain.length, i.id).toBeGreaterThan(10);
    }
  });
  it("exam questions include the right answer once among distinct options", () => {
    const random = seeded(7);
    for (const t of bankTopics) for (let k = 0; k < 40; k++) {
      const q = makeExamQuestion(t, random);
      expect(q.options.filter((o) => o === q.answer), q.id).toHaveLength(1);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
    }
  });
  it("the topic list and a mixed exam cover the new topics", () => {
    expect(topics.map((t) => t.id)).toEqual(expect.arrayContaining(bankTopics));
    const exam = buildExam(bankTopics, 30, seeded(3));
    expect(exam).toHaveLength(30);
    expect(new Set(exam.map((q) => q.id)).size).toBe(30);
  });
  it("group and period element questions are right and skip the f-block", () => {
    const random = seeded(11);
    for (let k = 0; k < 120; k++) {
      const g = makeQuestion("group", random), p = makeQuestion("period", random);
      expect(g.options).toContain(g.answer);
      expect(p.options).toContain(p.answer);
      expect(["Lanthanide", "Actinide"]).not.toContain(quizPool.find((e) => e.symbol === g.symbol)!.family);
    }
    expect(makeQuestion("group", () => 0.0, new Set()).answer).toBe("Group 1");
    expect(ROUND_LENGTH).toBe(60);
  });
});
