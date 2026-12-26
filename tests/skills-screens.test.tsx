import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { getStudySyllabus } from "@/lib/content/syllabus";
import { modeCan, type StudyMode } from "@/lib/study/access";
import type { StudyContext } from "@/lib/study/context";
import { commandWords, recordExercise, emptyCommandProgress, exercisesForWord } from "@/lib/study/commandWords";
import { generateTask, taskKinds, skillLabels } from "@/lib/study/graphSkills";
import { useStudyStore } from "@/lib/study/store";
import { CommandWordsTab } from "@/components/exam-prep/study/skills/CommandWordsTab";
import { GraphFigure } from "@/components/exam-prep/study/skills/GraphFigure";
import { GraphSkillsTab } from "@/components/exam-prep/study/skills/GraphSkillsTab";
import { SkillsView } from "@/components/exam-prep/study/skills/SkillsView";

// Server-render smoke tests: there is no DOM here, so these check what a first visit shows (and one with saved progress, supplied
// through the same store hook the screens use). Clicking and typing were not run in a browser; the marking and generators are
// covered by tests/command-words.test.ts and tests/graph-skills.test.ts.
vi.mock("@/lib/study/store", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/study/store")>()), useStudyStore: vi.fn() }));

const stored: Record<string, unknown> = {};
beforeEach(() => {
  for (const key of Object.keys(stored)) delete stored[key];
  vi.mocked(useStudyStore).mockImplementation(((_user: unknown, name: string, initial: unknown) => [name in stored ? stored[name] : initial, () => {}]) as never);
});

function context(subject: "chemistry" | "physics", mode: StudyMode, level = "igcse"): StudyContext {
  const syllabus = getStudySyllabus(subject, "cambridge", level)!;
  return { course: { board: "cambridge", level, subject }, syllabus, userId: "user-1", mode, can: (feature) => modeCan(mode, feature) };
}
const view = (ctx: StudyContext, tab?: "command-words" | "graphs") => renderToStaticMarkup(<SkillsView ctx={ctx} tab={tab} />);
const bad = ["NaN", "undefined", "Infinity", "[object Object]", "null"];

describe("skills screen", () => {
  for (const subject of ["chemistry", "physics"] as const) {
    it(`shows both tabs and the command-word trainer for ${subject}, free for everyone`, () => {
      const html = view(context(subject, "free"));
      expect(html).toContain('role="tablist"');
      expect(html).toContain("Command words");
      expect(html).toContain("Graph skills");
      expect(html).toContain("The 25 command words");
      for (const word of commandWords) expect(html).toContain(`>${word.word}`);
      expect(html).toContain("0 of 25");
      expect(html).toContain("None yet");
      expect(html).toContain(`${subject === "physics" ? "Physics" : "Chemistry"} example`);
      for (const text of bad) expect(html, text).not.toContain(text);
    });
  }
  it("marks the graphs tab as a subject-pass tool and shows the gate to a free student, with no graph shown", () => {
    const html = view(context("physics", "free"), "graphs");
    expect(html).toContain("Subject pass");
    expect(html).toContain("is part of a subject pass");
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("New set");
  });
  it("shows the graph practice to a buyer, with the picture, its text alternative and a table of values", () => {
    for (const subject of ["chemistry", "physics"] as const) {
      const html = view(context(subject, "buyer"), "graphs");
      expect(html).not.toContain("Subject pass");
      expect(html).toContain("Try this set again");
      expect(html).toContain("New set");
      expect(html).toContain('role="img"');
      expect(html).toContain("<title");
      expect(html).toContain("<desc");
      expect(html).toContain("Show the plotted values as a table");
      expect(html).toContain("Check answer");
      expect(html).toContain("Not tried yet");
      for (const text of bad) expect(html, `${subject} ${text}`).not.toContain(text);
    }
  });
  it("only offers A level graphs on advanced courses", () => {
    const school = renderToStaticMarkup(<GraphSkillsTab ctx={context("chemistry", "buyer", "igcse")} />);
    const advanced = renderToStaticMarkup(<GraphSkillsTab ctx={context("chemistry", "buyer", "a")} />);
    expect(school).not.toContain("includes the A level graphs");
    expect(advanced).toContain("includes the A level graphs");
  });
  it("shows saved command-word progress", () => {
    let progress = emptyCommandProgress;
    const [first, second] = exercisesForWord("state");
    progress = recordExercise(progress, first.id, true, 1000);
    progress = recordExercise(progress, second.id, true, 2000);
    stored["command-words"] = progress;
    const html = renderToStaticMarkup(<CommandWordsTab ctx={context("physics", "free")} />);
    expect(html).toContain("1 of 25");
    expect(html).toContain("✓ mastered");
    expect(html).toContain("100%");
    expect(html).toContain("Your latest results");
  });
  it("copes with a damaged saved record", () => {
    stored["command-words"] = { exercises: { nonsense: { attempts: "x" } }, recent: "no" };
    stored["graph-skills"] = { seed: "bad", skills: 5 };
    const html = view(context("chemistry", "buyer"), "graphs");
    expect(html).toContain("Not tried yet");
    for (const text of bad) expect(html, text).not.toContain(text);
  });
});

describe("graph figure", () => {
  it("draws every task kind with finite coordinates inside the picture", () => {
    for (const { kind } of taskKinds) for (const seed of [1, 2, 3]) {
      const task = generateTask(kind, seed);
      const html = renderToStaticMarkup(<GraphFigure figure={task.figure} title={task.title} />);
      for (const text of bad) expect(html, `${task.id} ${text}`).not.toContain(text);
      expect(html).toContain("<svg");
      expect(html).toContain(task.figure.caption);
      for (const found of html.matchAll(/\b(?:cx|x1|x2|x)="(-?[\d.]+)"/g)) expect(Number(found[1]), `${task.id} x`).toBeGreaterThanOrEqual(-1);
      for (const found of html.matchAll(/\b(?:cx|x1|x2)="(-?[\d.]+)"/g)) expect(Number(found[1]), `${task.id} x`).toBeLessThanOrEqual(441);
      for (const found of html.matchAll(/\b(?:cy|y1|y2)="(-?[\d.]+)"/g)) { expect(Number(found[1]), `${task.id} y`).toBeGreaterThanOrEqual(-1); expect(Number(found[1]), `${task.id} y`).toBeLessThanOrEqual(321); }
      // every kind of mark it draws is explained
      if (task.figure.overlays.some((item) => item.kind === "shade")) expect(html).toContain("Hatched area");
      if (task.figure.overlays.some((item) => item.kind === "tangent")) expect(html).toContain("tangent");
      if (task.figure.overlays.some((item) => item.kind === "candidate")) expect(html).toContain("Lines A, B and C");
      if (task.figure.letters) expect(html).toContain("Point");
    }
  });
  it("labels every skill in the filter", () => {
    const html = renderToStaticMarkup(<GraphSkillsTab ctx={context("physics", "buyer")} />);
    for (const label of Object.values(skillLabels)) expect(html).toContain(label);
  });
});
