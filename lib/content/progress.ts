"use client";
import { useSyncExternalStore } from "react";
import { conceptMeta, type ConceptId } from "./concepts";

// Practice progress is kept in this browser, one record per signed-in user (like the rest of LearnerKits
// progress today). Every write goes through recordAnswer / recordCheck, so moving it to the database later
// means changing this one file.

export type ConceptProgress = { solved: string[]; recent: number[]; attempts: number };
export type CheckScore = { best: number; last: number; attempts: number };
export type Progress = { concepts: Record<string, ConceptProgress>; checks: Record<string, CheckScore> };

const empty: Progress = { concepts: {}, checks: {} };
const keyFor = (userId: string | null | undefined) => `learnerkits-chemistry-progress-v1:${userId ?? "guest"}`;
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: Progress }>();

function read(userId: string | null | undefined): Progress {
  const key = keyFor(userId);
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* private mode */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = empty;
  try { if (raw) { const parsed = JSON.parse(raw) as Partial<Progress>; value = { concepts: parsed.concepts ?? {}, checks: parsed.checks ?? {} }; } } catch { value = empty; }
  cache.set(key, { raw, value });
  return value;
}
function write(userId: string | null | undefined, next: Progress) {
  const raw = JSON.stringify(next);
  try { localStorage.setItem(keyFor(userId), raw); } catch { /* the score still shows for this visit */ }
  cache.set(keyFor(userId), { raw, value: next });
  for (const listener of listeners) listener();
}

export function useProgress(userId: string | null | undefined): Progress {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); window.addEventListener("storage", listener); return () => { listeners.delete(listener); window.removeEventListener("storage", listener); }; },
    () => read(userId),
    () => empty,
  );
}

const recentWindow = 10;

/** Records one answered question. A question counts as solved once it has been answered fully correctly. */
export function recordAnswer(userId: string | null | undefined, conceptId: string, questionId: string, fullyCorrect: boolean) {
  const progress = read(userId);
  const before = progress.concepts[conceptId] ?? { solved: [], recent: [], attempts: 0 };
  const solved = fullyCorrect && !before.solved.includes(questionId) ? [...before.solved, questionId] : before.solved;
  write(userId, { ...progress, concepts: { ...progress.concepts, [conceptId]: { solved, recent: [...before.recent, fullyCorrect ? 1 : 0].slice(-recentWindow), attempts: before.attempts + 1 } } });
}

export function recordCheck(userId: string | null | undefined, key: string, percent: number): CheckScore {
  const progress = read(userId), before = progress.checks[key];
  const next = { best: Math.max(before?.best ?? 0, percent), last: percent, attempts: (before?.attempts ?? 0) + 1 };
  write(userId, { ...progress, checks: { ...progress.checks, [key]: next } });
  return next;
}

export function resetProgress(userId: string | null | undefined) { write(userId, empty); }

/** Questions solved out of all questions, across the given concepts. */
export function coverage(progress: Progress, conceptIds: readonly string[]) {
  let solved = 0, total = 0;
  for (const id of conceptIds) {
    total += conceptMeta[id as ConceptId]?.questions ?? 0;
    solved += progress.concepts[id]?.solved.length ?? 0;
  }
  return { solved, total, percent: total ? Math.round((solved / total) * 100) : 0 };
}

export type Mastery = { label: "Not started" | "Just started" | "Needs work" | "Getting there" | "Good" | "Strong"; percent: number | null; attempts: number };
/** Recent accuracy over the last ten answers, shown only after four answers. */
export function mastery(progress: Progress, conceptIds: readonly string[]): Mastery {
  const recent = conceptIds.flatMap((id) => progress.concepts[id]?.recent ?? []);
  const attempts = conceptIds.reduce((sum, id) => sum + (progress.concepts[id]?.attempts ?? 0), 0);
  if (!attempts) return { label: "Not started", percent: null, attempts };
  if (recent.length < 4) return { label: "Just started", percent: null, attempts };
  const percent = Math.round((recent.reduce((a, b) => a + b, 0) / recent.length) * 100);
  return { label: percent >= 80 ? "Strong" : percent >= 60 ? "Good" : percent >= 40 ? "Getting there" : "Needs work", percent, attempts };
}
