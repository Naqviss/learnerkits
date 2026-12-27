import { describe, expect, it } from "vitest";
import { questionsFor } from "@/lib/streak/questions";
import { subjectSlugs } from "@/lib/subjects/catalog";

describe("streak question banks", () => {
  it.each(subjectSlugs)("%s has at least 500 sound questions", (subject) => {
    const list = questionsFor(subject);
    expect(list.length).toBeGreaterThanOrEqual(500);
    expect(new Set(list.map((q) => q.prompt)).size).toBe(list.length);
    expect(new Set(list.map((q) => q.id)).size).toBe(list.length);
    for (const q of list) {
      expect(q.options).toContain(q.answer);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options.join(" ")).not.toMatch(/NaN|undefined|Infinity/);
      expect(q.prompt).not.toMatch(/NaN|undefined/);
    }
  });
});
