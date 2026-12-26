import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Progress } from "@/lib/content/progress";
import { getStudySyllabus, leavesOf, unitsOf } from "@/lib/content/syllabus";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import type { StudyContext } from "@/lib/study/context";
import { modeCan, type StudyMode } from "@/lib/study/access";
import { useProgress } from "@/lib/content/progress";
import { useStudyStore } from "@/lib/study/store";
import { GapFinder } from "@/components/exam-prep/study/plan/GapFinder";
import { ReadinessCard } from "@/components/exam-prep/study/plan/ReadinessCard";
import { Checklist } from "@/components/exam-prep/study/plan/Checklist";

// The screens are rendered on the server (no browser here), with the practice record and the saved checklist supplied
// through the same hooks the screens use. This checks what the student would be shown; clicks are covered by the pure tests.
vi.mock("@/lib/content/progress", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/content/progress")>()), useProgress: vi.fn() }));
vi.mock("@/lib/study/store", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/study/store")>()), useStudyStore: vi.fn() }));

const stored: Record<string, unknown> = {};
beforeEach(() => {
  for (const key of Object.keys(stored)) delete stored[key];
  vi.mocked(useProgress).mockReturnValue({ concepts: {}, checks: {} });
  vi.mocked(useStudyStore).mockImplementation(((_user: unknown, name: string, initial: unknown) => [name in stored ? stored[name] : initial, () => {}]) as never);
});

function context(subject: "chemistry" | "physics", mode: StudyMode): StudyContext {
  const syllabus = getStudySyllabus(subject, "cambridge", "igcse")!;
  return { course: { board: "cambridge", level: "igcse", subject }, syllabus, userId: "user-1", mode, can: (feature) => modeCan(mode, feature) };
}
const firstConcept = (leafIndex: number, syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!) => leavesOf(syllabus)[leafIndex].concepts[0];
const record = (right: number, wrong: number) => {
  const list = [...Array(right).fill(1), ...Array(wrong).fill(0)] as number[];
  return { solved: Array.from({ length: right }, (_, i) => `q${i}`), recent: list.slice(-10), attempts: list.length };
};
const rowCount = (html: string) => (html.match(/<li class="[^"]*" data-state="/g) ?? []).length;

describe("gap finder screen", () => {
  it("says plainly there is nothing to go on before any answer, and offers a first step", () => {
    const html = renderToStaticMarkup(<GapFinder ctx={context("chemistry", "free")} />);
    expect(html).toContain("Answer 10 questions and this will have something to say.");
    expect(html).toContain("/en/exam-prep?board=cambridge&amp;level=igcse&amp;subject=chemistry&amp;topic=");
    expect(rowCount(html)).toBe(0);
  });

  it("shows the five subtopics that need most help, why, and a link for each, with the rest behind a button", () => {
    const ctx = context("chemistry", "buyer"), leaves = leavesOf(ctx.syllabus);
    const progress: Progress = { concepts: { [firstConcept(3)]: record(1, 9), [firstConcept(4)]: record(4, 6), [firstConcept(5)]: record(9, 1) }, checks: {} };
    vi.mocked(useProgress).mockReturnValue(progress);
    const html = renderToStaticMarkup(<GapFinder ctx={ctx} />);
    expect(rowCount(html)).toBe(5);
    expect(html).toContain("Shaky");
    expect(html).toContain("10 attempts, 1 solved; recent answers 10% right");
    expect(html).toContain(`topic=${leaves[3].slug}`);
    expect(html.indexOf(leaves[3].title)).toBeLessThan(html.indexOf(leaves[4].title));
    expect(html).toContain(`See all ${leaves.length} subtopics`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("How this is ranked");
    expect(html).toContain("not a measurement of your memory");
    expect(html).toContain("<b>30</b> answers so far");
  });

  it("does not send a free student to subtopics they cannot open", () => {
    const ctx = context("chemistry", "free");
    vi.mocked(useProgress).mockReturnValue({ concepts: { [firstConcept(0)]: record(2, 8) }, checks: {} });
    const html = renderToStaticMarkup(<GapFinder ctx={ctx} />);
    const leaves = leavesOf(ctx.syllabus);
    expect(html).toContain(`topic=${leaves[0].slug}`);
    expect(html).toContain(`topic=${leaves[1].slug}`);
    expect(html).not.toContain(`topic=${leaves[5].slug}`);
  });

  it("works for physics", () => {
    const ctx = context("physics", "buyer"), leaves = leavesOf(ctx.syllabus);
    const id = leaves[0].concepts.find((concept) => (conceptMeta[concept as ConceptId]?.questions ?? 0) > 0)!;
    vi.mocked(useProgress).mockReturnValue({ concepts: { [id]: record(1, 9) }, checks: {} });
    const html = renderToStaticMarkup(<GapFinder ctx={ctx} />);
    expect(html).toContain("subject=physics");
    expect(html).toContain("Shaky");
    expect(rowCount(html)).toBe(5);
  });
});

describe("readiness screen", () => {
  it("is a subject-pass card for a free student and shows no number", () => {
    const html = renderToStaticMarkup(<ReadinessCard ctx={context("chemistry", "free")} />);
    expect(html).toContain("Part of a subject pass");
    expect(html).toContain("Exam readiness");
    expect(html).not.toContain("progressbar");
  });

  it("asks for ten answers before it gives an estimate", () => {
    vi.mocked(useProgress).mockReturnValue({ concepts: { [firstConcept(0)]: record(3, 1) }, checks: {} });
    const html = renderToStaticMarkup(<ReadinessCard ctx={context("chemistry", "buyer")} />);
    expect(html).toContain("Answer 10 questions and this will have an estimate.");
    expect(html).toContain("You have answered 4 so far: 6 more to go.");
    expect(html).not.toContain("How this is worked out");
  });

  it("shows the estimate, the working, a bar per unit and up to three raisers for a subscriber", () => {
    const ctx = context("chemistry", "buyer"), units = unitsOf(ctx.syllabus);
    vi.mocked(useProgress).mockReturnValue({ concepts: { [firstConcept(0)]: record(8, 2), [firstConcept(1)]: record(3, 7) }, checks: { [`${ctx.syllabus.id}:${leavesOf(ctx.syllabus)[0].slug}`]: { best: 70, last: 60, attempts: 1 } } });
    const html = renderToStaticMarkup(<ReadinessCard ctx={ctx} />);
    expect(html).toMatch(/<span class="[^"]*">\d{1,3}%<\/span>/);
    expect(html).toContain("not a predicted grade");
    expect(html).toContain("How this is worked out");
    expect(html).toContain("Estimate:");
    expect(html).toContain("Three things that would raise it most");
    expect((html.match(/role="progressbar"/g) ?? []).length).toBe(units.length + 1);
    expect((html.match(/<ol class="[^"]*">\s*<li/g) ?? []).length).toBeGreaterThanOrEqual(1);
    expect(html).toContain("Topic checks: 60%");
  });

  it("works for physics and for a no-board package student", () => {
    for (const mode of ["buyer", "package"] as const) {
      const ctx = context("physics", mode), leaves = leavesOf(ctx.syllabus);
      const id = leaves[0].concepts.find((concept) => (conceptMeta[concept as ConceptId]?.questions ?? 0) > 0)!;
      vi.mocked(useProgress).mockReturnValue({ concepts: { [id]: record(8, 2) }, checks: {} });
      const html = renderToStaticMarkup(<ReadinessCard ctx={ctx} />);
      expect(html).toContain("not a predicted grade");
      expect(html).toContain("subject=physics");
    }
  });
});

describe("checklist screen", () => {
  it("lists every subtopic of the syllabus with three labelled rating buttons and a lesson link", () => {
    const ctx = context("chemistry", "free"), leaves = leavesOf(ctx.syllabus);
    const html = renderToStaticMarkup(<Checklist ctx={ctx} />);
    expect((html.match(/Open the lesson/g) ?? []).length).toBe(leaves.length);
    expect((html.match(/aria-pressed="false"/g) ?? []).length).toBe(leaves.length * 3 + 2); // every rating button, plus the two filters that are not selected
    for (const word of ["Not yet", "Partly", "Confident"]) expect(html).toContain(word);
    expect(html).toContain(`<b>${leaves.length}</b> not rated yet`);
    expect(html).toContain(`Showing all ${leaves.length} subtopics.`);
    expect(html).toContain('role="status"');
    expect(html).toContain(`topic=${leaves[0].slug}`);
  });

  it("shows saved ratings as pressed buttons and counts them", () => {
    const ctx = context("chemistry", "free"), leaves = leavesOf(ctx.syllabus);
    stored[`checklist:${ctx.syllabus.id}`] = { version: 1, ratings: { [leaves[0].slug]: "green", [leaves[1].slug]: "red", [leaves[2].slug]: "amber" } };
    const html = renderToStaticMarkup(<Checklist ctx={ctx} />);
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(4); // three ratings, plus the selected "All" filter
    expect(html).toContain("<b>1</b> green");
    expect(html).toContain("<b>1</b> amber");
    expect(html).toContain("<b>1</b> red");
    expect(html).toContain(`<b>${leaves.length - 3}</b> not rated yet`);
  });

  it("tells the student when a rating and their practice disagree", () => {
    const ctx = context("chemistry", "free"), leaves = leavesOf(ctx.syllabus);
    stored[`checklist:${ctx.syllabus.id}`] = { version: 1, ratings: { [leaves[0].slug]: "green", [leaves[1].slug]: "red" } };
    vi.mocked(useProgress).mockReturnValue({ concepts: { [firstConcept(0)]: record(2, 8), [firstConcept(1)]: record(9, 1) }, checks: {} });
    const html = renderToStaticMarkup(<Checklist ctx={ctx} />);
    expect(html).toContain("You rated this green, but your recent answers here are 20% right.");
    expect(html).toContain("You rated this red, but your recent answers here are 90% right. You may know more than you think.");
    expect((html.match(/Compare with practice/g) ?? []).length).toBe(2);
  });

  it("ignores damaged saved data", () => {
    const ctx = context("chemistry", "free");
    stored[`checklist:${ctx.syllabus.id}`] = "not a record";
    expect(renderToStaticMarkup(<Checklist ctx={ctx} />)).toContain("not rated yet");
  });

  it("renders nothing for a no-board package, which has no checklist", () => {
    expect(renderToStaticMarkup(<Checklist ctx={context("chemistry", "package")} />)).toBe("");
  });

  it("works for physics", () => {
    const ctx = context("physics", "free"), leaves = leavesOf(ctx.syllabus);
    const html = renderToStaticMarkup(<Checklist ctx={ctx} />);
    expect((html.match(/Open the lesson/g) ?? []).length).toBe(leaves.length);
    expect(html).toContain("subject=physics");
  });
});
