import { coverage, mastery, type Progress } from "@/lib/content/progress";
import type { Leaf } from "@/lib/content/syllabus";

// The exam timetable and today's plan. Pure functions only, so the date sums and the plan rules are unit-tested.
//
// Every date here is one the student typed in. LearnerKits never publishes, looks up or checks an exam date, and nothing in
// this file knows any board's timetable. Dates are calendar days in the reader's own time zone (a date has no time zone of its own).

export type ExamEntry = {
  id: string;
  /** Free text, usually the subject's name ("Chemistry"). */
  subject: string;
  /** The paper, in the student's words ("Paper 2"). */
  title: string;
  /** Year-month-day, e.g. 2027-05-17. */
  date: string;
  /** Optional start time on the 24-hour clock, e.g. 09:30. */
  time?: string;
  note?: string;
};

export const examLimits = { subject: 40, title: 80, note: 200 } as const;

/** Where the student's exams are kept (see lib/study/store.ts): one list per user, covering every subject. Pass `initial` as useStudyStore's initial value. */
export const examStore = { name: "exams", initial: [] as ExamEntry[] };

// ---------- dates ----------

const dayMs = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** A real calendar date written year-month-day, or null (so 2027-02-30 and 17/05/2027 are both null). */
export function parseExamDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? { year, month, day } : null;
}
/** A time on the 24-hour clock written hours:minutes, or null. */
export function parseExamTime(value: string): { hours: number; minutes: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? { hours: Number(match[1]), minutes: Number(match[2]) } : null;
}
/** Today's date in the reader's own time zone, as year-month-day. */
export const todayString = (now: Date) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** Whole calendar days from today to the date (negative when it is past), or null when the date is not valid. */
export function daysUntil(date: string, now: Date): number | null {
  const parts = parseExamDate(date);
  if (!parts) return null;
  return Math.round((Date.UTC(parts.year, parts.month - 1, parts.day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / dayMs);
}

/** "Mon 17 May 2027". */
export function formatExamDate(date: string): string {
  const parts = parseExamDate(date);
  if (!parts) return date || "No date";
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "3 weeks and 2 days", "5 days", "Tomorrow", "Today". */
export function daysInWords(days: number): string {
  if (days <= 0) return days === 0 ? "Today" : plural(-days, "day");
  if (days === 1) return "Tomorrow";
  if (days < 7) return plural(days, "day");
  const weeks = Math.floor(days / 7), extra = days % 7;
  return extra ? `${plural(weeks, "week")} and ${plural(extra, "day")}` : plural(weeks, "week");
}

export type Countdown =
  | { state: "invalid" }
  | { state: "past"; daysAgo: number; label: string }
  | { state: "today"; label: string }
  | { state: "future"; days: number; weeks: number; label: string; words: string };

/**
 * Where one exam stands. An exam is past once its date is before today, or today when it has a start time that has already gone.
 * Today with no start time (or one still to come) counts as today, not past.
 */
export function countdown(exam: Pick<ExamEntry, "date" | "time">, now: Date): Countdown {
  const days = daysUntil(exam.date, now);
  if (days === null) return { state: "invalid" };
  if (days < 0) return { state: "past", daysAgo: -days, label: days === -1 ? "Yesterday" : `${-days} days ago` };
  if (days === 0) {
    const time = exam.time ? parseExamTime(exam.time) : null;
    if (time && time.hours * 60 + time.minutes <= now.getHours() * 60 + now.getMinutes()) return { state: "past", daysAgo: 0, label: "Earlier today" };
    return { state: "today", label: time ? `Today at ${exam.time}` : "Today" };
  }
  return { state: "future", days, weeks: Math.floor(days / 7), label: plural(days, "day"), words: daysInWords(days) };
}

const sortKey = (exam: Pick<ExamEntry, "date" | "time">) => `${exam.date} ${exam.time && parseExamTime(exam.time) ? exam.time : "99:99"}`;

/** Upcoming exams soonest first, past exams most recent first, and any entry whose date is not valid. */
export function splitExams(exams: readonly ExamEntry[], now: Date): { upcoming: ExamEntry[]; past: ExamEntry[]; invalid: ExamEntry[] } {
  const upcoming: ExamEntry[] = [], past: ExamEntry[] = [], invalid: ExamEntry[] = [];
  for (const exam of exams) {
    const state = countdown(exam, now).state;
    (state === "invalid" ? invalid : state === "past" ? past : upcoming).push(exam);
  }
  upcoming.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  past.sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  return { upcoming, past, invalid };
}

/** The exams that are for this subject (compared without regard to capital letters). */
export const examsForSubject = (exams: readonly ExamEntry[], subjectName: string) => exams.filter((exam) => exam.subject.trim().toLowerCase() === subjectName.trim().toLowerCase());

// ---------- the form ----------

export type ExamDraft = { subject: string; title: string; date: string; time: string; note: string };
export type DraftField = keyof ExamDraft;
export type DraftCheck = { ok: boolean; errors: Partial<Record<DraftField, string>>; /** Set when the date is real but already gone. The exam can still be saved. */ pastDate: boolean; warning?: string };

export const emptyDraft = (subject: string): ExamDraft => ({ subject, title: "", date: "", time: "", note: "" });
export const draftOf = (exam: ExamEntry): ExamDraft => ({ subject: exam.subject, title: exam.title, date: exam.date, time: exam.time ?? "", note: exam.note ?? "" });

/** Checks what the student typed, with a message for each problem. A date in the past is allowed (it goes to past exams) but flagged. */
export function checkDraft(draft: ExamDraft, now: Date): DraftCheck {
  const errors: DraftCheck["errors"] = {};
  const subject = draft.subject.trim(), title = draft.title.trim(), note = draft.note.trim();
  if (!subject) errors.subject = "Say which subject this exam is for.";
  else if (subject.length > examLimits.subject) errors.subject = `Keep the subject to ${examLimits.subject} characters or fewer.`;
  if (!title) errors.title = "Give the paper a name, for example “Paper 2”.";
  else if (title.length > examLimits.title) errors.title = `Keep the paper name to ${examLimits.title} characters or fewer.`;
  if (!draft.date) errors.date = "Choose the date of the exam.";
  else if (!parseExamDate(draft.date)) errors.date = "That is not a real date. Use the date picker, or type it as year-month-day, for example 2027-05-17.";
  if (draft.time && !parseExamTime(draft.time)) errors.time = "Use the 24-hour clock, for example 09:30, or leave the time empty.";
  if (note.length > examLimits.note) errors.note = `Keep the note to ${examLimits.note} characters or fewer.`;
  const days = errors.date ? null : daysUntil(draft.date, now);
  const pastDate = days !== null && days < 0;
  return { ok: Object.keys(errors).length === 0, errors, pastDate, warning: pastDate ? "That date has already passed, so this exam will go straight to your past exams. Check the year if you meant a future exam." : undefined };
}

/** The saved entry for a draft that passed checkDraft (text is trimmed; an empty time or note is left out). */
export function entryOf(draft: ExamDraft, id: string): ExamEntry {
  const time = draft.time.trim(), note = draft.note.trim();
  return { id, subject: draft.subject.trim(), title: draft.title.trim(), date: draft.date, ...(time ? { time } : {}), ...(note ? { note } : {}) };
}
export const newExamId = () => `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Adds an entry, or replaces the one with the same id. */
export const upsertExam = (exams: readonly ExamEntry[], entry: ExamEntry): ExamEntry[] => (exams.some((exam) => exam.id === entry.id) ? exams.map((exam) => (exam.id === entry.id ? entry : exam)) : [...exams, entry]);
export const removeExam = (exams: readonly ExamEntry[], id: string): ExamEntry[] => exams.filter((exam) => exam.id !== id);

/** Whatever was stored, as a list of entries. Anything that is not an entry is dropped; a date that is not valid is kept so the student can fix it. */
export function cleanExams(raw: unknown): ExamEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>(), out: ExamEntry[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const { id, subject, title, date, time, note } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof subject !== "string" || typeof title !== "string" || typeof date !== "string" || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, subject, title, date, ...(typeof time === "string" && time ? { time } : {}), ...(typeof note === "string" && note ? { note } : {}) });
  }
  return out;
}

// ---------- pacing ----------

/** A subtopic is finished when every one of its practice questions is solved: the tick on the course page. */
export const isFinished = (progress: Progress, leaf: Pick<Leaf, "concepts">) => leaf.concepts.length > 0 && coverage(progress, leaf.concepts).percent === 100;

/**
 * One plain sentence on how fast the student would need to go to finish the subtopics left before this exam. It is arithmetic on the
 * student's own date and progress, not a prediction.
 */
export function pacingLine(left: number, days: number): string {
  if (days < 0) return "";
  if (left === 0) return "You have finished every subtopic in this course. Use the time left for timed papers and for the subtopics your gap finder flags.";
  const topics = plural(left, "subtopic");
  if (days < 7) return days === 0 ? `${topics} still unfinished and the exam is today.` : `${topics} still unfinished and less than a week to go. Choose the ones you find hardest rather than trying to finish them all.`;
  const perWeek = Math.ceil(left / (days / 7));
  return `${topics} left to finish and ${daysInWords(days)} to go: about ${plural(perWeek, "subtopic")} a week.`;
}

// ---------- today's plan ----------

/** Same shape as one result of weakestLeaves() in lib/study/gaps.ts (extra fields are fine). `state` is a GapState; "shaky" and "slipping" are the ones the plan revisits. */
export type WeakLeaf = { slug: string; score: number; state: string };

export type PlanItem = {
  id: "continue" | "revisit" | "timed";
  /** Short label, e.g. "Continue". */
  kind: string;
  /** The subtopic, or the timed set. */
  title: string;
  /** Why it is on the list. */
  reason: string;
  /** The subtopic to open; absent for the timed set. */
  leaf?: string;
};
export type TodayPlan = { items: PlanItem[]; /** Plain statements about what the plan cannot say yet. */ notes: string[]; answered: number };

export const timedSetMarks = 20;
/** How far off an exam is "near" enough to put a timed set on the plan, in days. */
export const nearDays = 42;
export const maxPlanItems = 4;

export type PlanInput = {
  /** The subtopics the student can open, in teaching order. */
  leaves: readonly Leaf[];
  progress: Progress;
  /** Weakest first. Subtopics the student cannot open are ignored. */
  weak: readonly WeakLeaf[];
  /** Only the exams for this subject. */
  exams: readonly ExamEntry[];
  now: Date;
  /** False when the student's plan has no paper practice: the timed set is then left out. */
  canTimed: boolean;
};

/**
 * What to do today, at most four items, each with its reason: carry on with the next unfinished subtopic, look again at one weak or
 * slipping subtopic, and (when an exam is within six weeks) a short timed set. With little data it says so instead of guessing.
 * An exam within two weeks puts the timed set first.
 */
export function todayPlan({ leaves, progress, weak, exams, now, canTimed }: PlanInput): TodayPlan {
  const concepts = [...new Set(leaves.flatMap((leaf) => leaf.concepts))];
  const answered = concepts.reduce((sum, id) => sum + (progress.concepts[id]?.attempts ?? 0), 0);
  const items: PlanItem[] = [], notes: string[] = [];

  const next = leaves.find((leaf) => leaf.concepts.length > 0 && !isFinished(progress, leaf));
  if (next) {
    const done = coverage(progress, next.concepts);
    items.push({
      id: "continue", kind: "Continue", title: next.title, leaf: next.slug,
      reason: done.solved === 0 ? `You have not solved a question here yet. It is the next subtopic in ${next.unit.title}.` : `You have solved ${done.solved} of ${done.total} questions here, so finish it while it is fresh.`,
    });
  } else if (leaves.length) {
    notes.push("You have solved every question in every subtopic you can open. Use the time for timed papers and for looking again at your weakest subtopics.");
  }

  const bySlug = new Map(leaves.map((leaf) => [leaf.slug, leaf]));
  const candidates = weak.filter((item) => (item.state === "shaky" || item.state === "slipping") && bySlug.has(item.slug));
  const revisit = candidates.find((item) => item.slug !== next?.slug);
  if (revisit) {
    const leaf = bySlug.get(revisit.slug)!, level = mastery(progress, leaf.concepts);
    items.push({
      id: "revisit", kind: revisit.state === "slipping" ? "Slipping" : "Revisit", title: leaf.title, leaf: leaf.slug,
      reason: revisit.state === "slipping" ? "You did well here before, but it has not been practised for a while. A short look now keeps it from fading." : level.percent !== null ? `Your recent answers here are ${level.percent}% right. A second look now stops the gap growing.` : "Your recent answers here have been mixed. A second look now stops the gap growing.",
    });
  } else if (candidates.length) {
    // The only weak subtopic is the one already on the list as the next to continue.
  } else if (answered === 0) {
    notes.push("You have not answered any questions yet, so there is nothing to base a revision suggestion on. Answer a few and this list will start to point out where to look again.");
  } else {
    notes.push("No subtopic looks weak right now. A subtopic appears here once you have answered at least four questions in it and your recent accuracy is under 60%.");
  }

  const { upcoming } = splitExams(exams, now);
  const soon = upcoming.map((exam) => ({ exam, days: daysUntil(exam.date, now) as number })).find(({ days }) => days >= 1 && days <= nearDays);
  if (canTimed && soon) {
    const title = soon.exam.title;
    const timed: PlanItem = {
      id: "timed", kind: "Timed set", title: `A ${timedSetMarks}-mark timed set`,
      reason: `Your exam “${title}” is ${soon.days === 1 ? "tomorrow" : `in ${daysInWords(soon.days)}`}. Working to the clock is a good rehearsal. Choose the ${timedSetMarks}-mark size on the paper screen for a set that takes about ${timedSetMarks} minutes.`,
    };
    if (soon.days <= 14) items.unshift(timed); else items.push(timed);
  } else if (!upcoming.length) {
    notes.push("Add an exam date in the timetable and the plan will add timed practice as it gets close.");
  } else if (canTimed && (daysUntil(upcoming[0].date, now) as number) > nearDays) {
    notes.push(`Your next exam is more than ${nearDays / 7} weeks away. A timed set joins the plan once it is closer.`);
  }

  return { items: items.slice(0, maxPlanItems), notes, answered };
}
