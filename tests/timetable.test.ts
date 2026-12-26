import { describe, expect, it } from "vitest";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import type { Progress } from "@/lib/content/progress";
import { getStudySyllabus, leavesOf, type Leaf } from "@/lib/content/syllabus";
import {
  checkDraft, cleanExams, countdown, daysInWords, daysUntil, draftOf, emptyDraft, entryOf, examLimits, examsForSubject, formatExamDate, isFinished, maxPlanItems, nearDays, pacingLine, parseExamDate,
  parseExamTime, removeExam, splitExams, todayPlan, todayString, upsertExam, type ExamEntry, type PlanInput, type WeakLeaf,
} from "@/lib/study/timetable";

// Local-time dates (months are 0-based), so the tests mean the same in any time zone.
const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min);
const NOW = at(2026, 12, 26, 10, 0);
const exam = (id: string, date: string, over: Partial<ExamEntry> = {}): ExamEntry => ({ id, subject: "Chemistry", title: `Paper ${id}`, date, ...over });

describe("dates", () => {
  it("accepts only real calendar dates written year-month-day", () => {
    expect(parseExamDate("2027-05-17")).toEqual({ year: 2027, month: 5, day: 17 });
    expect(parseExamDate("2028-02-29")).not.toBeNull();
    for (const bad of ["2027-02-29", "2027-02-30", "2027-13-01", "2027-00-10", "17/05/2027", "2027-5-17", "", "tomorrow", "2027-05-17T09:00"]) expect(parseExamDate(bad), bad).toBeNull();
  });
  it("accepts times on the 24-hour clock only", () => {
    expect(parseExamTime("09:30")).toEqual({ hours: 9, minutes: 30 });
    expect(parseExamTime("23:59")).not.toBeNull();
    for (const bad of ["24:00", "9:30", "09:60", "9am", ""]) expect(parseExamTime(bad), bad).toBeNull();
  });
  it("counts whole calendar days from today, across month ends and clock changes", () => {
    expect(daysUntil("2026-12-26", NOW)).toBe(0);
    expect(daysUntil("2026-12-27", NOW)).toBe(1);
    expect(daysUntil("2027-01-02", NOW)).toBe(7);
    expect(daysUntil("2026-12-25", NOW)).toBe(-1);
    expect(daysUntil("2027-12-26", NOW)).toBe(365);
    // Across the March clock change the count is still whole days.
    expect(daysUntil("2027-04-01", at(2027, 3, 20, 23, 30))).toBe(12);
    expect(daysUntil("2027-03-29", at(2027, 3, 27, 0, 5))).toBe(2);
    expect(daysUntil("not a date", NOW)).toBeNull();
    expect(daysUntil("2027-02-30", NOW)).toBeNull();
  });
  it("does not change the day with the time of day", () => {
    expect(daysUntil("2026-12-27", at(2026, 12, 26, 0, 1))).toBe(1);
    expect(daysUntil("2026-12-27", at(2026, 12, 26, 23, 59))).toBe(1);
  });
  it("writes today's date and exam dates in words", () => {
    expect(todayString(at(2027, 3, 5))).toBe("2027-03-05");
    expect(formatExamDate("2027-05-17")).toMatch(/Mon.*17 May 2027/);
    expect(formatExamDate("junk")).toBe("junk");
    expect(formatExamDate("")).toBe("No date");
  });
  it("says a number of days in days and weeks", () => {
    expect(daysInWords(0)).toBe("Today");
    expect(daysInWords(1)).toBe("Tomorrow");
    expect(daysInWords(5)).toBe("5 days");
    expect(daysInWords(7)).toBe("1 week");
    expect(daysInWords(9)).toBe("1 week and 2 days");
    expect(daysInWords(14)).toBe("2 weeks");
    expect(daysInWords(23)).toBe("3 weeks and 2 days");
  });
});

describe("the countdown", () => {
  it("counts days and whole weeks to a future exam", () => {
    expect(countdown({ date: "2027-01-18" }, NOW)).toEqual({ state: "future", days: 23, weeks: 3, label: "23 days", words: "3 weeks and 2 days" });
    expect(countdown({ date: "2026-12-27" }, NOW)).toMatchObject({ state: "future", days: 1, weeks: 0, label: "1 day", words: "Tomorrow" });
  });
  it("calls an exam later today today, and one whose start time has gone past", () => {
    expect(countdown({ date: "2026-12-26" }, NOW)).toEqual({ state: "today", label: "Today" });
    expect(countdown({ date: "2026-12-26", time: "14:00" }, NOW)).toEqual({ state: "today", label: "Today at 14:00" });
    expect(countdown({ date: "2026-12-26", time: "09:00" }, NOW)).toEqual({ state: "past", daysAgo: 0, label: "Earlier today" });
    expect(countdown({ date: "2026-12-26", time: "10:00" }, NOW).state).toBe("past");
    // A time that is not valid is ignored rather than guessed at.
    expect(countdown({ date: "2026-12-26", time: "soon" }, NOW).state).toBe("today");
  });
  it("calls an earlier date past", () => {
    expect(countdown({ date: "2026-12-25" }, NOW)).toEqual({ state: "past", daysAgo: 1, label: "Yesterday" });
    expect(countdown({ date: "2026-12-16" }, NOW)).toEqual({ state: "past", daysAgo: 10, label: "10 days ago" });
  });
  it("flags a date that is not valid", () => {
    expect(countdown({ date: "2027-02-30" }, NOW)).toEqual({ state: "invalid" });
    expect(countdown({ date: "" }, NOW)).toEqual({ state: "invalid" });
  });
});

describe("sorting the timetable", () => {
  it("lists upcoming exams soonest first, with a start time breaking a tie, and folds past exams away", () => {
    const list = [
      exam("late", "2027-06-08"), exam("pm", "2027-05-17", { time: "14:00" }), exam("am", "2027-05-17", { time: "09:00" }), exam("untimed", "2027-05-17"),
      exam("old", "2026-11-01"), exam("older", "2026-06-01"), exam("bad", "2027-02-30"), exam("today", "2026-12-26"),
    ];
    const { upcoming, past, invalid } = splitExams(list, NOW);
    expect(upcoming.map((item) => item.id)).toEqual(["today", "am", "pm", "untimed", "late"]);
    expect(past.map((item) => item.id)).toEqual(["old", "older"]);
    expect(invalid.map((item) => item.id)).toEqual(["bad"]);
  });
  it("moves an exam into the past list once its date has gone, without changing the stored data", () => {
    const list = [exam("a", "2026-12-26")];
    expect(splitExams(list, at(2026, 12, 26, 8)).upcoming).toHaveLength(1);
    expect(splitExams(list, at(2026, 12, 27, 8)).past).toHaveLength(1);
  });
  it("picks out the exams for one subject, ignoring capital letters", () => {
    const list = [exam("a", "2027-05-01"), exam("b", "2027-05-02", { subject: "physics " }), exam("c", "2027-05-03", { subject: "Biology" })];
    expect(examsForSubject(list, "Physics").map((item) => item.id)).toEqual(["b"]);
    expect(examsForSubject(list, "chemistry").map((item) => item.id)).toEqual(["a"]);
  });
});

describe("adding and editing an exam", () => {
  const ok = { subject: "Chemistry", title: "Paper 2", date: "2027-05-17", time: "", note: "" };
  it("accepts a complete future exam", () => {
    expect(checkDraft(ok, NOW)).toEqual({ ok: true, errors: {}, pastDate: false, warning: undefined });
    expect(checkDraft({ ...ok, time: "09:30", note: "Calculator allowed" }, NOW).ok).toBe(true);
  });
  it("explains each missing or wrong part", () => {
    const check = checkDraft({ subject: " ", title: "", date: "", time: "9am", note: "x".repeat(examLimits.note + 1) }, NOW);
    expect(check.ok).toBe(false);
    expect(Object.keys(check.errors).sort()).toEqual(["date", "note", "subject", "time", "title"]);
    expect(check.errors.date).toBe("Choose the date of the exam.");
    expect(checkDraft({ ...ok, date: "2027-02-30" }, NOW).errors.date).toMatch(/not a real date/);
    expect(checkDraft({ ...ok, title: "x".repeat(examLimits.title + 1) }, NOW).errors.title).toMatch(/80 characters/);
  });
  it("lets a past date be saved but says plainly that it has passed", () => {
    const check = checkDraft({ ...ok, date: "2026-12-01" }, NOW);
    expect(check.ok).toBe(true);
    expect(check.pastDate).toBe(true);
    expect(check.warning).toMatch(/already passed/);
    expect(checkDraft({ ...ok, date: "2026-12-26" }, NOW).pastDate).toBe(false);
  });
  it("saves trimmed text and leaves out an empty time or note", () => {
    expect(entryOf({ subject: " Physics ", title: " Paper 4 ", date: "2027-05-17", time: " ", note: "" }, "x1")).toEqual({ id: "x1", subject: "Physics", title: "Paper 4", date: "2027-05-17" });
    expect(entryOf({ ...ok, time: "09:30", note: " bring a ruler " }, "x2")).toEqual({ id: "x2", subject: "Chemistry", title: "Paper 2", date: "2027-05-17", time: "09:30", note: "bring a ruler" });
  });
  it("turns an entry back into a form for editing", () => {
    const entry = entryOf({ ...ok, time: "09:30", note: "note" }, "x");
    expect(draftOf(entry)).toEqual({ ...ok, time: "09:30", note: "note" });
    expect(draftOf(exam("y", "2027-05-17"))).toEqual({ subject: "Chemistry", title: "Paper y", date: "2027-05-17", time: "", note: "" });
    expect(emptyDraft("Physics")).toEqual({ subject: "Physics", title: "", date: "", time: "", note: "" });
  });
  it("adds, replaces and deletes by id without touching the others", () => {
    const a = exam("a", "2027-05-01"), b = exam("b", "2027-05-02");
    const list = upsertExam(upsertExam([], a), b);
    expect(list).toEqual([a, b]);
    expect(upsertExam(list, { ...a, title: "Changed" })).toEqual([{ ...a, title: "Changed" }, b]);
    expect(removeExam(list, "a")).toEqual([b]);
    expect(removeExam(list, "zzz")).toEqual(list);
  });
  it("reads stored data safely", () => {
    expect(cleanExams(null)).toEqual([]);
    expect(cleanExams("nope")).toEqual([]);
    const kept = cleanExams([exam("a", "2027-05-01", { time: "09:00", note: "n" }), exam("a", "2027-05-02"), { id: 5 }, null, "x", { id: "b", subject: "S", title: "T", date: "2027-02-30" }]);
    expect(kept.map((item) => item.id)).toEqual(["a", "b"]);
    expect(kept[0]).toEqual({ id: "a", subject: "Chemistry", title: "Paper a", date: "2027-05-01", time: "09:00", note: "n" });
    // A date that is not valid is kept, so the student can see it and fix it.
    expect(countdown(kept[1], NOW).state).toBe("invalid");
  });
});

describe("the pacing line", () => {
  it("works out subtopics a week from the subtopics left and the days left", () => {
    expect(pacingLine(40, 70)).toBe("40 subtopics left to finish and 10 weeks to go: about 4 subtopics a week.");
    expect(pacingLine(10, 21)).toBe("10 subtopics left to finish and 3 weeks to go: about 4 subtopics a week.");
    expect(pacingLine(1, 70)).toBe("1 subtopic left to finish and 10 weeks to go: about 1 subtopic a week.");
    expect(pacingLine(12, 9)).toBe("12 subtopics left to finish and 1 week and 2 days to go: about 10 subtopics a week.");
  });
  it("is honest when there is under a week, or nothing left, or the date has gone", () => {
    expect(pacingLine(12, 3)).toMatch(/^12 subtopics still unfinished and less than a week to go/);
    expect(pacingLine(5, 0)).toBe("5 subtopics still unfinished and the exam is today.");
    expect(pacingLine(0, 30)).toMatch(/finished every subtopic/);
    expect(pacingLine(5, -2)).toBe("");
  });
});

// ---------- today's plan, on real Chemistry content ----------

const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
const leaves = leavesOf(syllabus).filter((leaf) => leaf.concepts.length > 0);
const none: Progress = { concepts: {}, checks: {} };
const solveAll = (progress: Progress, leaf: Leaf): Progress => ({
  ...progress,
  concepts: { ...progress.concepts, ...Object.fromEntries(leaf.concepts.map((id) => [id, { solved: Array.from({ length: conceptMeta[id as ConceptId].questions }, (_, n) => `${id}-${n}`), recent: [1, 1, 1, 1, 1], attempts: 5 }])) },
});
const answerBadly = (progress: Progress, leaf: Leaf): Progress => ({
  ...progress,
  concepts: { ...progress.concepts, ...Object.fromEntries(leaf.concepts.map((id) => [id, { solved: [], recent: [0, 0, 0, 0, 1], attempts: 5 }])) },
});
const plan = (over: Partial<PlanInput> = {}) => todayPlan({ leaves, progress: none, weak: [], exams: [], now: NOW, canTimed: true, ...over });
const weakOf = (leaf: Leaf, state = "shaky"): WeakLeaf => ({ slug: leaf.slug, score: 80, state });

describe("today's plan", () => {
  it("with no practice and no exams, offers the first subtopic and says what it cannot do yet", () => {
    const result = plan();
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ id: "continue", leaf: leaves[0].slug, title: leaves[0].title });
    expect(result.items[0].reason).toMatch(/not solved a question here yet/);
    expect(result.answered).toBe(0);
    expect(result.notes.join(" ")).toMatch(/not answered any questions yet/);
    expect(result.notes.join(" ")).toMatch(/Add an exam date/);
  });
  it("continues with the next unfinished subtopic, with progress in the reason", () => {
    const first = solveAll(none, leaves[0]);
    expect(plan({ progress: first }).items[0]).toMatchObject({ id: "continue", leaf: leaves[1].slug });
    const total = leaves[1].concepts.reduce((sum, id) => sum + conceptMeta[id as ConceptId].questions, 0);
    const partway: Progress = { ...first, concepts: { ...first.concepts, [leaves[1].concepts[0]]: { solved: ["a", "b"], recent: [1, 1, 1, 1], attempts: 4 } } };
    expect(plan({ progress: partway }).items[0].reason).toBe(`You have solved 2 of ${total} questions here, so finish it while it is fresh.`);
  });
  it("adds one weak subtopic to revisit, with its recent accuracy, and not the one already being continued", () => {
    const weakLeaf = leaves[3];
    const progress = answerBadly(solveAll(solveAll(solveAll(none, leaves[0]), leaves[1]), leaves[2]), weakLeaf);
    const result = plan({ progress, weak: [weakOf(weakLeaf)] });
    // The weak subtopic is also the next unfinished one, so it is listed once, as the one to continue, and nothing is claimed about "no weak subtopics".
    expect(result.items.map((item) => item.id)).toEqual(["continue"]);
    expect(result.items[0].leaf).toBe(weakLeaf.slug);
    const other = plan({ progress: answerBadly(solveAll(none, leaves[0]), leaves[5]), weak: [weakOf(leaves[5])] });
    expect(other.items.map((item) => item.id)).toEqual(["continue", "revisit"]);
    expect(other.items[1]).toMatchObject({ leaf: leaves[5].slug, kind: "Revisit" });
    expect(other.items[1].reason).toMatch(/recent answers here are \d+% right/);
    expect(other.notes.join(" ")).not.toMatch(/No subtopic looks weak/);
    expect(result.notes.join(" ")).not.toMatch(/No subtopic looks weak/);
  });
  it("describes a slipping subtopic as one that has not been practised, not as weak", () => {
    const progress = solveAll(none, leaves[0]);
    const item = plan({ progress, weak: [weakOf(leaves[0], "slipping")] }).items.find((entry) => entry.id === "revisit")!;
    expect(item.kind).toBe("Slipping");
    expect(item.reason).toMatch(/not been practised for a while/);
  });
  it("ignores subtopics that are not weak, not open to the student, or only new", () => {
    const progress = solveAll(none, leaves[0]);
    for (const state of ["new", "early", "secure"]) expect(plan({ progress, weak: [weakOf(leaves[2], state)] }).items.some((item) => item.id === "revisit"), state).toBe(false);
    expect(plan({ progress, weak: [{ slug: "not-in-this-course", score: 90, state: "shaky" }] }).items.some((item) => item.id === "revisit")).toBe(false);
  });
  it("says so when answers exist but nothing is weak", () => {
    const result = plan({ progress: solveAll(none, leaves[0]) });
    expect(result.items.some((item) => item.id === "revisit")).toBe(false);
    expect(result.notes.join(" ")).toMatch(/No subtopic looks weak right now/);
  });
  it("adds a timed set when an exam in range is near, first when it is within two weeks", () => {
    const soon = plan({ exams: [exam("a", "2027-01-05", { title: "Paper 2" })] });
    expect(soon.items.map((item) => item.id)).toEqual(["timed", "continue"]);
    expect(soon.items[0].reason).toBe("Your exam “Paper 2” is in 1 week and 3 days. Working to the clock is a good rehearsal. Choose the 20-mark size on the paper screen for a set that takes about 20 minutes.");
    const later = plan({ exams: [exam("a", "2027-02-01")] });
    expect(later.items.map((item) => item.id)).toEqual(["continue", "timed"]);
    expect(plan({ exams: [exam("a", "2026-12-27")] }).items[0].reason).toMatch(/is tomorrow\./);
  });
  it("leaves the timed set out when the exam is far off, today, past or the plan has no paper practice", () => {
    expect(plan({ exams: [exam("far", "2027-06-01")] }).items.some((item) => item.id === "timed")).toBe(false);
    expect(plan({ exams: [exam("far", "2027-06-01")] }).notes.join(" ")).toMatch(/more than 6 weeks away/);
    expect(plan({ exams: [exam("t", "2026-12-26", { time: "14:00" })] }).items.some((item) => item.id === "timed")).toBe(false);
    expect(plan({ exams: [exam("p", "2026-12-01")] }).items.some((item) => item.id === "timed")).toBe(false);
    expect(plan({ exams: [exam("a", "2027-01-05")], canTimed: false }).items.some((item) => item.id === "timed")).toBe(false);
    const edge = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + nearDays, 9);
    expect(plan({ exams: [exam("e", todayString(edge))] }).items.some((item) => item.id === "timed")).toBe(true);
    expect(plan({ exams: [exam("e", todayString(new Date(edge.getTime() + 86_400_000 + 3_600_000)))] }).items.some((item) => item.id === "timed")).toBe(false);
  });
  it("uses the soonest exam in range and never lists more than four items", () => {
    const result = plan({ progress: answerBadly(solveAll(none, leaves[0]), leaves[4]), weak: [weakOf(leaves[4]), weakOf(leaves[5])], exams: [exam("b", "2027-02-01"), exam("a", "2027-01-04", { title: "First" })] });
    expect(result.items.length).toBeLessThanOrEqual(maxPlanItems);
    expect(result.items.find((item) => item.id === "timed")!.reason).toMatch(/“First”/);
    expect(result.items.filter((item) => item.id === "revisit")).toHaveLength(1);
  });
  it("says there is nothing left to continue once every open subtopic is finished", () => {
    const open = leaves.slice(0, 2);
    const progress = open.reduce(solveAll, none);
    const result = plan({ leaves: open, progress });
    expect(result.items.some((item) => item.id === "continue")).toBe(false);
    expect(result.notes.join(" ")).toMatch(/solved every question in every subtopic you can open/);
    expect(plan({ leaves: [] }).items).toEqual([]);
  });
  it("counts only answers in the subtopics it can see", () => {
    const progress = answerBadly(none, leaves[8]);
    expect(plan({ progress, leaves: leaves.slice(0, 2) }).answered).toBe(0);
    expect(plan({ progress }).answered).toBeGreaterThan(0);
  });
  it("tells finished subtopics from unfinished ones", () => {
    expect(isFinished(none, leaves[0])).toBe(false);
    expect(isFinished(solveAll(none, leaves[0]), leaves[0])).toBe(true);
    expect(isFinished(solveAll(none, leaves[0]), { concepts: [] })).toBe(false);
  });
});
