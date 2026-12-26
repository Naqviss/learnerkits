import { describe, expect, it } from "vitest";
import { mentions } from "@/lib/content/check";
import {
  arrangeChoices, buildSession, commandWords, emptyCommandProgress, exerciseById, exercises, exercisesForWord, highlightWord, masteryTarget, normaliseProgress,
  recordExercise, suggestTicks, summarise, wordById, wordGroups, wordStatus,
  type ChoiceExercise, type Exercise, type WriteExercise,
} from "@/lib/study/commandWords";

// Text the student reads. The `any` lists are what a student might type, so they are left out of the notation checks.
const strings = (value: unknown): string[] => typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.entries(value).filter(([key]) => key !== "any").flatMap(([, item]) => strings(item)) : [];
const choice = (): ChoiceExercise[] => exercises.filter((exercise): exercise is ChoiceExercise => exercise.kind !== "write");
const writes = (): WriteExercise[] => exercises.filter((exercise): exercise is WriteExercise => exercise.kind === "write");
const commandAt = (question: string, word: string) => new RegExp(`(^|[.?!]\\s+)${word}\\b`, "i").test(question);

describe("command word entries", () => {
  it("has about 25 distinct words, each fully written", () => {
    expect(commandWords.length).toBeGreaterThanOrEqual(25);
    expect(new Set(commandWords.map((word) => word.id)).size).toBe(commandWords.length);
    const groups = new Set(wordGroups.map((group) => group.id));
    for (const entry of commandWords) {
      expect(entry.id, entry.id).toBe(entry.word.toLowerCase());
      expect(groups.has(entry.group), entry.id).toBe(true);
      expect(entry.asks.length, entry.id).toBeGreaterThan(30);
      expect(entry.earns.length, entry.id).toBeGreaterThanOrEqual(2);
      expect(entry.loses.length, entry.id).toBeGreaterThanOrEqual(2);
      expect(entry.length.length, entry.id).toBeGreaterThan(10);
      for (const subject of ["chemistry", "physics"] as const) {
        expect(entry.examples[subject].question.length, `${entry.id} ${subject}`).toBeGreaterThan(15);
        expect(entry.examples[subject].answer.length, `${entry.id} ${subject}`).toBeGreaterThan(1);
        expect(commandAt(entry.examples[subject].question, entry.id), `${entry.id} ${subject} example starts with its word`).toBe(true);
      }
      if (entry.contrast) { expect(wordById(entry.contrast.with), `${entry.id} contrast`).toBeTruthy(); expect(entry.contrast.with).not.toBe(entry.id); }
    }
  });
  it("covers every word the brief names", () => {
    const named = ["state", "describe", "explain", "calculate", "suggest", "deduce", "outline", "compare", "define", "determine", "evaluate", "justify", "predict", "sketch", "identify", "give", "name", "plan", "analyse", "estimate", "derive", "verify", "show", "comment", "discuss"];
    for (const id of named) expect(wordById(id), id).toBeTruthy();
  });
});

describe("exercises", () => {
  it("has 60 or more, with unique ids, for both subjects and all four kinds", () => {
    expect(exercises.length).toBeGreaterThanOrEqual(60);
    expect(new Set(exercises.map((exercise) => exercise.id)).size).toBe(exercises.length);
    for (const subject of ["chemistry", "physics"] as const) expect(exercises.filter((exercise) => exercise.subject === subject).length, subject).toBeGreaterThanOrEqual(30);
    for (const kind of ["pick", "missing", "match", "write"] as const) expect(exercises.filter((exercise) => exercise.kind === kind).length, kind).toBeGreaterThanOrEqual(10);
  });
  it("gives every word at least two exercises, so it can be mastered", () => {
    for (const entry of commandWords) expect(exercisesForWord(entry.id).length, entry.id).toBeGreaterThanOrEqual(masteryTarget);
    for (const exercise of exercises) expect(wordById(exercise.word), exercise.id).toBeTruthy();
  });
  it("has a valid key on every choice exercise", () => {
    for (const exercise of choice()) {
      expect(Number.isInteger(exercise.answer) && exercise.answer >= 0 && exercise.answer < exercise.options.length, exercise.id).toBe(true);
      expect(new Set(exercise.options).size, `${exercise.id} options are distinct`).toBe(exercise.options.length);
      for (const option of exercise.options) expect(option.trim().length, exercise.id).toBeGreaterThan(0);
      if (exercise.kind === "pick") {
        expect(exercise.options.length, exercise.id).toBe(3);
        expect(exercise.notes.length, exercise.id).toBe(3);
        for (const note of exercise.notes) expect(note.length, exercise.id).toBeGreaterThan(10);
        expect(commandAt(exercise.question, exercise.word), `${exercise.id} question has its command word`).toBe(true);
      }
      if (exercise.kind === "missing") {
        expect(exercise.options.length, exercise.id).toBe(4);
        expect(commandAt(exercise.question, exercise.word), exercise.id).toBe(true);
        expect(exercise.given.length, exercise.id).toBeGreaterThan(5);
        expect(exercise.why.length, exercise.id).toBeGreaterThan(30);
      }
      if (exercise.kind === "match") {
        expect(exercise.options.length, exercise.id).toBe(4);
        expect(exercise.question.startsWith("____"), exercise.id).toBe(true);
        expect(exercise.options[exercise.answer].toLowerCase(), `${exercise.id} key is its own word`).toBe(exercise.word);
        expect(exercise.model.length, exercise.id).toBeGreaterThan(5);
      }
    }
  });
  it("lets only one option be the missing item or the fitting answer: exactly one 'nothing is missing' at most", () => {
    for (const exercise of choice().filter((item) => item.kind === "missing")) {
      const nothing = exercise.options.filter((option) => /^nothing/i.test(option));
      expect(nothing.length, exercise.id).toBeLessThanOrEqual(1);
      if (nothing.length === 1 && exercise.options[exercise.answer] === nothing[0]) expect(exercise.id).toBe("state-missing-p1");
    }
  });
  it("lets a model answer earn every credited point of a written exercise, and a blank answer none", () => {
    for (const exercise of writes()) {
      expect(exercise.points.length, exercise.id).toBeGreaterThanOrEqual(2);
      expect(commandAt(exercise.question, exercise.word), exercise.id).toBe(true);
      for (const point of exercise.points) { expect(point.any.length, exercise.id).toBeGreaterThan(0); expect(point.text.length, exercise.id).toBeGreaterThan(8); }
      expect(suggestTicks(exercise, exercise.model), `${exercise.id} model earns every point`).toEqual(exercise.points.map(() => true));
      expect(suggestTicks(exercise, "I do not know."), exercise.id).toEqual(exercise.points.map(() => false));
      expect(suggestTicks(exercise, "").some(Boolean), exercise.id).toBe(false);
      // The question alone must not hand over all the marks.
      expect(suggestTicks(exercise, exercise.question).every(Boolean), `${exercise.id} question must not earn full marks`).toBe(false);
      for (const point of exercise.points) for (const keyword of point.any) expect(mentions(exercise.model, keyword) || point.any.some((other) => mentions(exercise.model, other)), exercise.id).toBe(true);
    }
  });
  it("uses the notation of the platform and British spelling", () => {
    const text = strings([commandWords, exercises]);
    for (const item of text) {
      expect(item, item).not.toMatch(/\b(m\/s|kg\/m3|mol\/dm3|g\/cm3|cm3|dm3)\b/);
      expect(item, item).not.toMatch(/\^|->|\d\s*x\s*10/);
      expect(item, item).not.toMatch(/\b(colou?r)ed?\b.*\bcolor\b|\bcolor\b|analyz|recogniz|behavior|\bcenter\b|\bliter\b|organiz/i);
    }
  });
});

describe("choices", () => {
  it("are arranged the same way for the same seed, and the key follows the right option", () => {
    for (const exercise of choice()) {
      const first = arrangeChoices(exercise, 7), second = arrangeChoices(exercise, 7);
      expect(first).toEqual(second);
      expect(first.options[first.answer]).toBe(exercise.options[exercise.answer]);
      expect([...first.options].sort()).toEqual([...exercise.options].sort());
      expect(first.order.map((index) => exercise.options[index])).toEqual(first.options);
    }
  });
  it("move the right answer around from one seed to the next", () => {
    const positions = new Set<number>();
    const exercise = choice()[0];
    for (let seed = 1; seed <= 40; seed++) positions.add(arrangeChoices(exercise, seed).answer);
    expect(positions.size).toBeGreaterThan(1);
  });
});

describe("highlightWord", () => {
  it("finds the command word at the start or at the start of a later sentence", () => {
    expect(highlightWord("Explain why ice floats.", "explain")).toEqual({ before: "", hit: "Explain", after: " why ice floats." });
    const found = highlightWord("A gas is made. Identify the gas.", "identify");
    expect(found.before + found.hit + found.after).toBe("A gas is made. Identify the gas.");
    expect(found.hit).toBe("Identify");
    expect(highlightWord("No such word.", "explain").hit).toBe("");
  });
});

describe("progress", () => {
  const first = (word: string, index = 0) => exercisesForWord(word)[index].id;
  it("starts empty and counts nothing", () => {
    const summary = summarise(emptyCommandProgress);
    expect(summary).toMatchObject({ practised: 0, mastered: 0, attempts: 0, right: 0 });
    expect(summary.total).toBe(commandWords.length);
    expect(wordStatus(emptyCommandProgress, "explain").state).toBe("new");
  });
  it("records an attempt and keeps the latest result per exercise", () => {
    let progress = recordExercise(emptyCommandProgress, first("explain"), false, 1);
    expect(wordStatus(progress, "explain")).toMatchObject({ tried: 1, rightNow: 0, state: "practising" });
    progress = recordExercise(progress, first("explain"), true, 2);
    expect(progress.exercises[first("explain")]).toEqual({ attempts: 2, right: 1, last: true });
    progress = recordExercise(progress, first("explain"), false, 3);
    expect(progress.exercises[first("explain")].last).toBe(false);
    expect(progress.recent.map((item) => item.ok)).toEqual([false, true, false]);
    expect(emptyCommandProgress.recent).toHaveLength(0);
  });
  it("calls a word mastered once two different exercises were right the last time", () => {
    let progress = recordExercise(emptyCommandProgress, first("state", 0), true, 1);
    progress = recordExercise(progress, first("state", 0), true, 2);
    expect(wordStatus(progress, "state").state).toBe("practising");
    progress = recordExercise(progress, first("state", 1), true, 3);
    expect(wordStatus(progress, "state")).toMatchObject({ rightNow: 2, state: "mastered" });
    progress = recordExercise(progress, first("state", 1), false, 4);
    expect(wordStatus(progress, "state").state).toBe("practising");
    expect(summarise(progress)).toMatchObject({ practised: 1, mastered: 0, attempts: 4, right: 3 });
  });
  it("ignores unknown exercises, keeps only the last results and survives damaged records", () => {
    expect(recordExercise(emptyCommandProgress, "no-such-exercise", true, 1)).toBe(emptyCommandProgress);
    let progress = emptyCommandProgress;
    for (let index = 0; index < 50; index++) progress = recordExercise(progress, first("name"), index % 2 === 0, index);
    expect(progress.recent).toHaveLength(30);
    expect(progress.recent.at(-1)?.at).toBe(49);
    expect(normaliseProgress(null)).toEqual(emptyCommandProgress);
    expect(normaliseProgress("nonsense")).toEqual(emptyCommandProgress);
    const cleaned = normaliseProgress({ exercises: { [first("name")]: { attempts: 3, right: 9, last: 1 }, gone: { attempts: 1, right: 1, last: true }, [first("give")]: { attempts: "x" } }, recent: [{ id: first("name"), ok: true, at: 4 }, { id: "gone", ok: true, at: 5 }, 7] });
    expect(Object.keys(cleaned.exercises)).toEqual([first("name")]);
    expect(cleaned.exercises[first("name")]).toEqual({ attempts: 3, right: 3, last: true });
    expect(cleaned.recent).toEqual([{ id: first("name"), ok: true, at: 4 }]);
  });
});

describe("sessions", () => {
  const ids = (list: Exercise[]) => list.map((exercise) => exercise.id);
  it("are the same for the same seed and differ for another", () => {
    const a = buildSession(emptyCommandProgress, { subject: "chemistry", count: 10, seed: 3 }), b = buildSession(emptyCommandProgress, { subject: "chemistry", count: 10, seed: 3 }), other = buildSession(emptyCommandProgress, { subject: "chemistry", count: 10, seed: 4 });
    expect(ids(a)).toEqual(ids(b));
    expect(ids(a)).not.toEqual(ids(other));
  });
  it("hold the requested number from the student's subject, one per word at first", () => {
    for (const subject of ["chemistry", "physics"] as const) {
      const session = buildSession(emptyCommandProgress, { subject, count: 10, seed: 9 });
      expect(session).toHaveLength(10);
      expect(session.every((exercise) => exercise.subject === subject)).toBe(true);
      expect(new Set(session.map((exercise) => exercise.word)).size).toBe(10);
    }
  });
  it("put exercises not yet tried, then ones answered wrongly, ahead of ones answered rightly", () => {
    const pool = exercises.filter((exercise) => exercise.subject === "physics");
    let progress = emptyCommandProgress;
    for (const exercise of pool.slice(0, pool.length - 5)) progress = recordExercise(progress, exercise.id, true, 1);
    progress = recordExercise(progress, pool[0].id, false, 2);
    const session = buildSession(progress, { subject: "physics", count: 6, seed: 1 });
    const untried = new Set(ids(pool.slice(pool.length - 5)));
    expect(session.filter((exercise) => untried.has(exercise.id))).toHaveLength(5);
    expect(ids(session)).toContain(pool[0].id);
  });
  it("cover every exercise of one word, the student's subject first", () => {
    const session = buildSession(emptyCommandProgress, { subject: "physics", count: 3, seed: 2, word: "explain" });
    expect(ids(session).sort()).toEqual(ids(exercisesForWord("explain")).sort());
    const firstOther = session.findIndex((exercise) => exercise.subject !== "physics");
    expect(session.slice(firstOther).every((exercise) => exercise.subject !== "physics")).toBe(true);
    expect(exerciseById(session[0].id)).toBeTruthy();
  });
});
