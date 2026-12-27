"use client";

import { useSyncExternalStore } from "react";
import { localDay, recordActivity } from "@/lib/app/progress";
import { isSubjectSlug, type SubjectSlug } from "@/lib/subjects/catalog";
import { emptyStreak, finishLesson, restore, type SubjectStreak } from "./engine";

// Streaks stay on this device. The leaderboard (leaderboard.ts) gets only the subject, day and points.
const KEY = "learnerkits-streaks-v1";

export type StreakState = {
  chosen: SubjectSlug[];
  subjects: Partial<Record<SubjectSlug, SubjectStreak>>;
  reminder: { on: boolean; hour: number; minute: number };
};
const empty: StreakState = { chosen: [], subjects: {}, reminder: { on: false, hour: 18, minute: 0 } };

export function parseState(raw: string | null): StreakState {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (!v || !Array.isArray(v.chosen)) return empty;
    return { chosen: v.chosen.filter(isSubjectSlug), subjects: v.subjects ?? {}, reminder: { ...empty.reminder, ...v.reminder } };
  } catch { return empty; }
}

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: StreakState } | null = null;
export function readStreaks(): StreakState {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!cache || cache.raw !== raw) cache = { raw, value: parseState(raw) };
  return cache.value;
}
function write(next: StreakState) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full */ }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}
/** Null while the page is still the server render, so screens don't flash the first-run picker. */
export const useStreaks = () => useSyncExternalStore<StreakState | null>(subscribe, readStreaks, () => null);

export const subjectStreak = (state: StreakState, subject: SubjectSlug) => ({ ...emptyStreak, ...state.subjects[subject] });
const update = (subject: SubjectSlug, change: (s: SubjectStreak) => SubjectStreak) => {
  const state = readStreaks();
  write({ ...state, subjects: { ...state.subjects, [subject]: change(subjectStreak(state, subject)) } });
};
export const chooseSubjects = (chosen: SubjectSlug[]) => write({ ...readStreaks(), chosen });
export const setReminder = (reminder: StreakState["reminder"]) => write({ ...readStreaks(), reminder });
export function saveLesson(subject: SubjectSlug, asked: string[], missed: string[], today = localDay()) {
  update(subject, (s) => finishLesson(s, asked, missed, today));
  recordActivity(today);
}
export const restoreStreak = (subject: SubjectSlug, today = localDay()) => update(subject, (s) => restore(s, today));
