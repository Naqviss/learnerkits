import type { Progress } from "@/lib/content/progress";
import type { PracticeDates } from "./gaps";

// The practice record in lib/content/progress.ts keeps counts and recent right/wrong answers but no dates, and the gap
// finder, the readiness estimate and the "today" plan all need to know how long it is since a subtopic was practised.
// This pure module keeps a small log beside the record: for each lesson, how many answers it had the last time anything
// looked, and the day that count last grew. (Moving dates into progress.ts later would replace only this file.)
//
// Honesty rules:
//   - the first time the log is made, practice that already exists gets NO date (it is older than the log, and we do not
//     know when). Dates are only ever written for answers that were seen arriving;
//   - once the log exists, any lesson with more answers than before is dated now;
//   - if the answer count goes down the record was reset, so the date is dropped.
// Mount <PracticeClock> once in the study area so every answer is seen within a moment of being given.

export type PracticeLog = {
  /** When the log was first made. Practice older than this has no date. */
  since: number;
  /** Per lesson: the answer count when last seen, and the moment it last grew (absent when unknown). */
  concepts: Record<string, { attempts: number; at?: number }>;
};

/** What the log should be after looking at the current practice record. Returns the same object when nothing changed. */
export function observePractice(log: PracticeLog | null | undefined, progress: Pick<Progress, "concepts">, now: number): PracticeLog {
  if (!log) {
    const concepts: PracticeLog["concepts"] = {};
    for (const [id, record] of Object.entries(progress.concepts)) if (record.attempts > 0) concepts[id] = { attempts: record.attempts };
    return { since: now, concepts };
  }
  let next: PracticeLog["concepts"] | null = null;
  const edit = () => (next ??= { ...log.concepts });
  for (const [id, record] of Object.entries(progress.concepts)) {
    const before = log.concepts[id]?.attempts ?? 0;
    if (record.attempts > before) edit()[id] = { attempts: record.attempts, at: now };
    else if (record.attempts < before) { if (record.attempts === 0) delete edit()[id]; else edit()[id] = { attempts: record.attempts }; }
  }
  for (const id of Object.keys(log.concepts)) if (!(id in progress.concepts)) delete edit()[id];
  return next ? { ...log, concepts: next } : log;
}

/**
 * The last-practised day of every lesson that has one. A `last` timestamp on the practice record itself (if progress.ts ever
 * records one) wins over the log, so the day it is added the log becomes a fallback.
 */
export function practiceDates(log: PracticeLog | null | undefined, progress?: Pick<Progress, "concepts">): PracticeDates {
  const dates: Record<string, number> = {};
  for (const [id, entry] of Object.entries(log?.concepts ?? {})) if (typeof entry.at === "number") dates[id] = entry.at;
  for (const [id, record] of Object.entries(progress?.concepts ?? {})) {
    const last = (record as { last?: unknown }).last;
    if (typeof last === "number" && Number.isFinite(last)) dates[id] = last;
  }
  return dates;
}

/** Makes a saved log safe to use: a damaged or foreign value becomes null (so a fresh log is started), never an error. */
export function cleanLog(raw: unknown): PracticeLog | null {
  if (!raw || typeof raw !== "object") return null;
  const { since, concepts } = raw as { since?: unknown; concepts?: unknown };
  if (typeof since !== "number" || !Number.isFinite(since) || !concepts || typeof concepts !== "object") return null;
  const kept: PracticeLog["concepts"] = {};
  for (const [id, entry] of Object.entries(concepts as Record<string, unknown>)) {
    const { attempts, at } = (entry ?? {}) as { attempts?: unknown; at?: unknown };
    if (typeof attempts !== "number" || !Number.isFinite(attempts) || attempts < 0) continue;
    kept[id] = typeof at === "number" && Number.isFinite(at) ? { attempts, at } : { attempts };
  }
  return { since, concepts: kept };
}
