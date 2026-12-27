import { currentStreak, withDay } from "@/lib/app/progress";
import { hash, type Question } from "./questions/make";

export const LESSON_LENGTH = 10;
export const MAX_MISSED_DAYS = 2;
export const RESTORE_EVERY_DAYS = 7;

export type SubjectStreak = { days: number[]; best: number; xp: number; right: string[]; wrong: string[]; restoredOn: number };
export const emptyStreak: SubjectStreak = { days: [], best: 0, xp: 0, right: [], wrong: [], restoredOn: 0 };

export const streakOf = (s: SubjectStreak, today: number) => currentStreak(s.days, today);
export const doneToday = (s: SubjectStreak, today: number) => s.days.includes(today);

export type Mood = "new" | "done" | "waiting" | "missed";

/** How one subject's streak is doing: drives the face on the Home button. */
export function moodOf(s: SubjectStreak, today: number): Mood {
  if (doneToday(s, today)) return "done";
  if (streakOf(s, today)) return "waiting";
  return s.days.length ? "missed" : "new";
}
/** One face for all chosen subjects: a miss matters most, then anything still to do. */
export const overallMood = (moods: Mood[]): Mood => (["missed", "waiting", "new", "done"] as const).find((m) => moods.includes(m)) ?? "new";

/** Ten questions: a few earlier mistakes first, then new ones from easy to hard. */
export function pickLesson(questions: Question[], s: SubjectStreak, today: number): Question[] {
  const right = new Set(s.right), wrong = new Set(s.wrong);
  const shuffled = [...questions].sort((a, b) => hash(`${today}:${s.xp}:${a.id}`) - hash(`${today}:${s.xp}:${b.id}`));
  const mistakes = shuffled.filter((q) => wrong.has(q.id)).slice(0, 3);
  const fresh = shuffled.filter((q) => !right.has(q.id) && !wrong.has(q.id)).sort((a, b) => a.level - b.level);
  // Everything answered: go round again.
  const rest = shuffled.filter((q) => !mistakes.includes(q) && !fresh.includes(q));
  return [...mistakes, ...fresh, ...rest].slice(0, LESSON_LENGTH);
}

/** Records a finished lesson. `missed` holds the ids answered wrongly on the first try. */
export function finishLesson(s: SubjectStreak, asked: string[], missed: string[], today: number): SubjectStreak {
  const bad = new Set(missed), good = asked.filter((id) => !bad.has(id));
  const days = withDay(s.days, today);
  return {
    ...s, days,
    best: Math.max(s.best, currentStreak(days, today)),
    xp: s.xp + good.length * 10 + missed.length * 2,
    right: [...new Set([...s.right.filter((id) => !bad.has(id)), ...good])],
    wrong: [...new Set([...s.wrong.filter((id) => !good.includes(id)), ...missed])],
  };
}

/** A recently broken streak that a rewarded ad can repair, or null. */
export function restorable(s: SubjectStreak, today: number): { missed: number[]; length: number } | null {
  if (s.restoredOn && today - s.restoredOn < RESTORE_EVERY_DAYS) return null;
  const earlier = s.days.filter((d) => d < today);
  if (!earlier.length) return null;
  const last = Math.max(...earlier), gap = today - last - 1;
  if (gap < 1 || gap > MAX_MISSED_DAYS) return null;
  return { missed: Array.from({ length: gap }, (_, i) => last + 1 + i), length: currentStreak(earlier, last) };
}

export function restore(s: SubjectStreak, today: number): SubjectStreak {
  const broken = restorable(s, today);
  if (!broken) return s;
  const days = broken.missed.reduce(withDay, s.days);
  return { ...s, days, restoredOn: today, best: Math.max(s.best, currentStreak(days, today)) };
}
