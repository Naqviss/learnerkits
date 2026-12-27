"use client";

import { useSyncExternalStore } from "react";
import { challengeTarget, challenges, type Challenge } from "@/lib/simulations/chemistry/kit";
import type { CardBook, ExamQuestion, Topic } from "@/lib/simulations/chemistry/practice";

// Progress kept on this device only: days active (the streak), the daily build, flashcards, exam
// history, balanced equations and the reminder setting. Nothing leaves the phone. The pure helpers
// below take the stored values as arguments, so the tests can check them without storage.

/** Days since 1970 in the device's own time zone, so a "day" turns over at local midnight. */
export const localDay = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / 86_400_000);

// ---------------------------------------------------------------- A tiny storage store

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();
const keys = new Set<string>();

function readKey<T>(key: string, parse: (raw: string | null) => T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  const value = parse(raw);
  cache.set(key, { raw, value });
  return value;
}
function writeKey(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key && keys.has(e.key)) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
const json = <T,>(fallback: T, check: (v: unknown) => v is T) => (raw: string | null): T => {
  try { const v: unknown = raw ? JSON.parse(raw) : fallback; return check(v) ? v : fallback; } catch { return fallback; }
};
function store<T>(key: string, fallback: T, check: (v: unknown) => v is T) {
  keys.add(key);
  const parse = json(fallback, check);
  return {
    get: () => readKey(key, parse),
    set: (value: T) => writeKey(key, value),
    // eslint-disable-next-line react-hooks/rules-of-hooks
    use: () => useSyncExternalStore(subscribe, () => readKey(key, parse), () => fallback),
  };
}
const isNumberList = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => Number.isInteger(x));
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// ---------------------------------------------------------------- Activity and streak

const activity = store<number[]>("learnerkits-activity-days-v1", [], isNumberList);
export const useActivityDays = activity.use;

/** Pure: adds `day` to a sorted list of active days, keeping the most recent 400. */
export const withDay = (days: number[], day: number) => days.includes(day) ? days : [...days, day].sort((a, b) => a - b).slice(-400);
/** Pure: days in a row ending today, or ending yesterday (the streak survives until today ends). */
export function currentStreak(days: number[], today: number) {
  const set = new Set(days);
  let end = set.has(today) ? today : set.has(today - 1) ? today - 1 : null;
  if (end === null) return 0;
  let n = 0;
  while (set.has(end)) { n++; end--; }
  return n;
}
export function bestStreak(days: number[]) {
  let best = 0, run = 0, prev = NaN;
  for (const d of [...new Set(days)].sort((a, b) => a - b)) { run = d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
export function recordActivity(day = localDay()) {
  const days = activity.get();
  if (!days.includes(day)) activity.set(withDay(days, day));
}
/** One-time: carry the old daily-shape streak over so nobody loses their streak with this update. */
export function migrateShapeStreak(lastDay: number, streak: number) {
  if (activity.get().length || lastDay < 0 || streak <= 0) return;
  activity.set(Array.from({ length: Math.min(streak, 400) }, (_, i) => lastDay - streak + 1 + i));
}

// ---------------------------------------------------------------- Daily build challenge

const dailyBuilds = store<number[]>("learnerkits-daily-builds-v1", [], isNumberList);
export const useDailyBuilds = dailyBuilds.use;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
let dailyPool: { pool: Challenge[]; stride: number } | null = null;
/**
 * Pure: the same challenge for everyone on a given day. Only molecules of 18 atoms or fewer are used,
 * so a daily build always fits a short session; a stride coprime with the pool size visits every one
 * of them once per cycle, mixing easy and harder.
 */
export function dailyChallenge(day: number): Challenge {
  if (!dailyPool) {
    const pool = challenges.filter((c) => challengeTarget(c).atoms.length <= 18);
    let stride = Math.max(1, Math.round(pool.length * 0.618));
    while (gcd(stride, pool.length) !== 1) stride++;
    dailyPool = { pool, stride };
  }
  const { pool, stride } = dailyPool;
  return pool[(((day * stride) % pool.length) + pool.length) % pool.length];
}
export const dailyPoolSize = () => (dailyChallenge(0), dailyPool!.pool.length);
export function markDailyBuild(day = localDay()) {
  const days = dailyBuilds.get();
  if (!days.includes(day)) dailyBuilds.set(withDay(days, day));
  recordActivity(day);
}

// ---------------------------------------------------------------- Practice sessions (today's third goal)

const practiceDays = store<number[]>("learnerkits-practice-days-v1", [], isNumberList);
export const usePracticeDays = practiceDays.use;
export function markPractice(day = localDay()) {
  const days = practiceDays.get();
  if (!days.includes(day)) practiceDays.set(withDay(days, day));
  recordActivity(day);
}

// ---------------------------------------------------------------- Flashcards

const isBook = (v: unknown): v is CardBook => isObject(v) && Object.values(v).every((s) => isObject(s) && Number.isInteger(s.box) && Number.isInteger(s.due));
const cards = store<CardBook>("learnerkits-flashcards-v1", {}, isBook);
export const useCardBook = cards.use;
export const saveCardBook = (book: CardBook) => cards.set(book);
export const getCardBook = cards.get;

// ---------------------------------------------------------------- Exam history and mistakes

export type ExamRecord = { day: number; topics: Topic[]; score: number; total: number; seconds: number; timed: boolean };
export type ExamLog = { history: ExamRecord[]; mistakes: ExamQuestion[] };
const isExamLog = (v: unknown): v is ExamLog => isObject(v) && Array.isArray(v.history) && Array.isArray(v.mistakes);
const exams = store<ExamLog>("learnerkits-exams-v1", { history: [], mistakes: [] }, isExamLog);
export const useExamLog = exams.use;
/** Pure: adds a finished exam. Mistakes keep the newest 60, one per question; questions answered right are removed. */
export function withExam(log: ExamLog, record: ExamRecord, wrong: ExamQuestion[], right: string[]): ExamLog {
  const fixed = new Set(right), fresh = new Set(wrong.map((q) => q.id));
  return {
    history: [...log.history, record].slice(-50),
    mistakes: [...wrong, ...log.mistakes.filter((q) => !fresh.has(q.id) && !fixed.has(q.id))].slice(0, 60),
  };
}
export function saveExam(record: ExamRecord, wrong: ExamQuestion[], right: string[]) {
  exams.set(withExam(exams.get(), record, wrong, right));
  markPractice(record.day);
}
export const clearMistakes = () => exams.set({ ...exams.get(), mistakes: [] });

// ---------------------------------------------------------------- Balanced equations

const balanced = store<string[]>("learnerkits-balanced-v1", [], isStringList);
export const useBalanced = balanced.use;
export function markBalanced(id: string) {
  const list = balanced.get();
  if (!list.includes(id)) balanced.set([...list, id]);
  markPractice();
}

// ---------------------------------------------------------------- Reminder

export type Reminder = { on: boolean; hour: number; minute: number };
const isReminder = (v: unknown): v is Reminder => isObject(v) && typeof v.on === "boolean" && Number.isInteger(v.hour) && Number.isInteger(v.minute);
const reminder = store<Reminder>("learnerkits-reminder-v1", { on: false, hour: 18, minute: 0 }, isReminder);
export const useReminder = reminder.use;
export const saveReminder = (r: Reminder) => reminder.set(r);
export const getReminder = reminder.get;

// ---------------------------------------------------------------- Badges

export type BadgeInput = {
  solved: number; saved: number; best: number; dailyBuilds: number; shapesAnswered: number;
  mastered: number; symbolsMastered: number; exams: { score: number; total: number }[]; balanced: number;
};
export type Badge = { id: string; title: string; detail: string; have: number; need: number; earned: boolean };
const badge = (id: string, title: string, detail: string, have: number, need: number): Badge => ({ id, title, detail, have: Math.min(have, need), need, earned: have >= need });

/** Pure: every badge with progress toward it. */
export function badges(s: BadgeInput): Badge[] {
  const bestExam = s.exams.filter((e) => e.total >= 10).reduce((m, e) => Math.max(m, e.score / e.total), 0);
  return [
    badge("first-build", "First build", "Solve your first challenge", s.solved, 1),
    badge("builder-10", "Builder", "Solve 10 challenges", s.solved, 10),
    badge("builder-30", "Chemist", "Solve 30 challenges", s.solved, 30),
    badge("builder-60", "Master builder", `Solve all ${challenges.length} challenges`, s.solved, challenges.length),
    badge("collector", "Collector", "Save 5 molecules", s.saved, 5),
    badge("streak-3", "Warming up", "Practise 3 days in a row", s.best, 3),
    badge("streak-7", "One week", "Practise 7 days in a row", s.best, 7),
    badge("streak-30", "Unstoppable", "Practise 30 days in a row", s.best, 30),
    badge("daily-7", "Daily builder", "Finish 7 daily builds", s.dailyBuilds, 7),
    badge("shapes-20", "Shape spotter", "Answer 20 daily shape questions", s.shapesAnswered, 20),
    badge("symbols-20", "First 20 elements", "Master the first 20 element symbols in flashcards", s.symbolsMastered, 20),
    badge("cards-50", "Memory", "Master 50 flashcards", s.mastered, 50),
    badge("exam-90", "Top marks", "Score 90% or more in a practice test of 10+ questions", Math.round(bestExam * 100), 90),
    badge("balance-10", "Balancer", "Balance 10 equations", s.balanced, 10),
  ];
}
