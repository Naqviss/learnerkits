"use client";

import { useSyncExternalStore } from "react";

// Favourites and recently opened simulations. Both live only in this device's storage.
const FAVOURITES = "learnerkits-favourites-v1";
const RECENT = "learnerkits-recent-v1";
const SEARCHES = "learnerkits-searches-v1";
const RECENT_LIMIT = 8;
const none: string[] = [];

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: string[] }>();

function read(key: string): string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked: behave as empty */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = none;
  try { const parsed = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) value = parsed.filter((item): item is string => typeof item === "string"); } catch { /* ignore a damaged value */ }
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: string[]) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === FAVOURITES || event.key === RECENT || event.key === SEARCHES) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

export const useFavourites = () => useSyncExternalStore(subscribe, () => read(FAVOURITES), () => none);
export const useRecent = () => useSyncExternalStore(subscribe, () => read(RECENT), () => none);

export function toggleFavourite(slug: string) {
  const current = read(FAVOURITES);
  write(FAVOURITES, current.includes(slug) ? current.filter((item) => item !== slug) : [slug, ...current]);
}

export function rememberOpened(slug: string) {
  write(RECENT, [slug, ...read(RECENT).filter((item) => item !== slug)].slice(0, RECENT_LIMIT));
}

export const useSearchHistory = () => useSyncExternalStore(subscribe, () => read(SEARCHES), () => none);

export function rememberSearch(input: string) {
  const query = input.trim();
  if (query) write(SEARCHES, [query, ...read(SEARCHES).filter(item => item.toLowerCase() !== query.toLowerCase())].slice(0, 5));
}
