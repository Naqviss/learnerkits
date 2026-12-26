"use client";
import { useCallback, useRef, useSyncExternalStore } from "react";

// One small per-user store for the study tools (notes, highlights, plan, confidence ratings, focus log,
// exam dates, settings). Data is kept in this browser, one record per signed-in user and per name, in the
// same way practice progress is (lib/content/progress.ts). Every read and write goes through this
// file, so moving a record to the database later means changing only this file.

const prefix = "learnerkits-study-v1";
const keyFor = (userId: string | null | undefined, name: string) => `${prefix}:${userId ?? "guest"}:${name}`;
const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function emit(key: string) { for (const listener of listeners.get(key) ?? []) listener(); }

/** Reads one record. Returns `initial` when nothing is saved or the saved text is damaged. */
export function readStudy<T>(userId: string | null | undefined, name: string, initial: T): T {
  const key = keyFor(userId, name);
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* private mode: nothing is saved */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = initial;
  try { if (raw !== null) value = JSON.parse(raw) as T; } catch { value = initial; }
  cache.set(key, { raw, value });
  return value;
}

/** Saves one record and tells every component that shows it. */
export function writeStudy<T>(userId: string | null | undefined, name: string, value: T) {
  const key = keyFor(userId, name);
  const raw = JSON.stringify(value);
  try { localStorage.setItem(key, raw); } catch { /* the change still shows for this visit */ }
  cache.set(key, { raw, value });
  emit(key);
}

export function clearStudy(userId: string | null | undefined, name: string) {
  const key = keyFor(userId, name);
  try { localStorage.removeItem(key); } catch { /* ignore */ }
  cache.delete(key);
  emit(key);
}

/**
 * A saved record as React state. `initial` is only used when nothing is saved yet; pass a constant or a value
 * that never changes, because it is the stable server and first-render snapshot.
 * The setter accepts a value or an updater, like useState.
 */
export function useStudyStore<T>(userId: string | null | undefined, name: string, initial: T): [T, (next: T | ((previous: T) => T)) => void] {
  const first = useRef(initial);
  const key = keyFor(userId, name);
  const value = useSyncExternalStore(
    (listener) => {
      let set = listeners.get(key);
      if (!set) { set = new Set(); listeners.set(key, set); }
      set.add(listener);
      const onStorage = (event: StorageEvent) => { if (event.key === key) { cache.delete(key); listener(); } };
      window.addEventListener("storage", onStorage);
      return () => { set!.delete(listener); window.removeEventListener("storage", onStorage); };
    },
    () => readStudy(userId, name, first.current),
    () => first.current,
  );
  const set = useCallback((next: T | ((previous: T) => T)) => {
    const current = readStudy(userId, name, first.current);
    writeStudy(userId, name, typeof next === "function" ? (next as (previous: T) => T)(current) : next);
  }, [userId, name]);
  return [value, set];
}
