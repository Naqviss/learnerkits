"use client";

import { useSyncExternalStore } from "react";
import { parseStructure, type Structure } from "@/lib/simulations/chemistry/builder";

// "My molecules" and solved challenges, kept on this device.
const SAVED = "learnerkits-my-molecules-v1";
const SOLVED = "learnerkits-solved-challenges-v1";
export const MAX_SAVED = 30;

export type SavedMolecule = { id: string; name: string; structure: Structure; at: string };

/** Pure: reads a stored list, dropping anything damaged. */
export function readSaved(raw: string | null): SavedMolecule[] {
  try {
    const list: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.flatMap((item): SavedMolecule[] => {
      try {
        if (!item || typeof item.id !== "string" || typeof item.name !== "string") return [];
        return [{ id: item.id, name: item.name.slice(0, 60), at: String(item.at ?? ""), structure: parseStructure(JSON.stringify(item.structure)) }];
      } catch { return []; }
    }).slice(0, MAX_SAVED);
  } catch { return []; }
}
export const withSaved = (list: SavedMolecule[], name: string, structure: Structure, id: string, at: string): SavedMolecule[] | null =>
  list.length >= MAX_SAVED ? null : [{ id, name: name.trim().slice(0, 60) || "My molecule", structure, at }, ...list];
export const withRenamed = (list: SavedMolecule[], id: string, name: string) => list.map((m) => m.id === id ? { ...m, name: name.trim().slice(0, 60) || m.name } : m);
export const withoutSaved = (list: SavedMolecule[], id: string) => list.filter((m) => m.id !== id);

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();
function read<T>(key: string, parse: (raw: string | null) => T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* blocked */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  const value = parse(raw);
  cache.set(key, { raw, value });
  return value;
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full */ }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === SAVED || e.key === SOLVED) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

const noSaved: SavedMolecule[] = [];
const noSolved: string[] = [];
const parseSolved = (raw: string | null): string[] => { try { const v = raw ? JSON.parse(raw) : []; return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };

export const useSavedMolecules = () => useSyncExternalStore(subscribe, () => read(SAVED, readSaved), () => noSaved);
export const useSolvedChallenges = () => useSyncExternalStore(subscribe, () => read(SOLVED, parseSolved), () => noSolved);

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random().toString(36).slice(2)}`);
/** Returns false when the list is full. */
export function saveMolecule(name: string, structure: Structure): boolean {
  const next = withSaved(read(SAVED, readSaved), name, structure, newId(), new Date().toISOString());
  if (!next) return false;
  write(SAVED, next); return true;
}
export const renameMolecule = (id: string, name: string) => write(SAVED, withRenamed(read(SAVED, readSaved), id, name));
export const deleteMolecule = (id: string) => write(SAVED, withoutSaved(read(SAVED, readSaved), id));
export function markSolved(id: string) {
  const list = read(SOLVED, parseSolved);
  if (!list.includes(id)) write(SOLVED, [...list, id]);
}
