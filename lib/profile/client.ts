"use client";

import { useEffect, useSyncExternalStore } from "react";
import { classroom } from "@/lib/classroom/client";
import type { UserProfile } from "./fields";

// One shared copy of the signed-in user's registration profile for every client component (the
// workspace shell, the onboarding dialog, Exam Prep). Loaded once per user from POST /api/classroom
// and cached in localStorage so returning visitors see their workspace without waiting.
//   loading — not known yet · missing — signed in but never registered (show the form)
//   error — the profile could not be loaded (do not block the user) · ready — profile holds it

export type ProfileState = { userId: string | null; status: "loading" | "missing" | "error" | "ready"; profile: UserProfile | null };

const idle: ProfileState = { userId: null, status: "loading", profile: null };
let state: ProfileState = idle;
const listeners = new Set<() => void>();
const cacheKey = (userId: string) => `learnerkits-profile:${userId}`;

function set(next: ProfileState) {
  state = next;
  for (const listener of listeners) listener();
}

function readCache(userId: string): UserProfile | null {
  try { const value = localStorage.getItem(cacheKey(userId)); return value ? JSON.parse(value) as UserProfile : null; } catch { return null; }
}

function writeCache(userId: string, profile: UserProfile) {
  try { localStorage.setItem(cacheKey(userId), JSON.stringify(profile)); } catch { /* optional cache */ }
}

let loadingFor: string | null = null;
function load(userId: string) {
  if (state.userId === userId || loadingFor === userId) return;
  loadingFor = userId;
  const cached = readCache(userId);
  set(cached ? { userId, status: "ready", profile: cached } : { userId, status: "loading", profile: null });
  void classroom<{ profile: UserProfile | null }>("profile").then((result) => {
    if (loadingFor !== userId) return;
    loadingFor = null;
    if (!result.ok) { if (!cached) set({ userId, status: "error", profile: null }); return; }
    if (result.data.profile) { writeCache(userId, result.data.profile); set({ userId, status: "ready", profile: result.data.profile }); }
    else set({ userId, status: "missing", profile: null });
  });
}

/** The registration profile for this signed-in user (pass null when signed out). */
export function useProfile(userId: string | null | undefined): ProfileState {
  const current = useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => state, () => idle);
  useEffect(() => {
    if (userId) load(userId);
    else if (state.userId) { loadingFor = null; set(idle); }
  }, [userId]);
  return userId && current.userId === userId ? current : idle;
}

/** Saves the registration form. Resolves with an error message, or null when saved. */
export async function saveProfile(userId: string, profile: UserProfile): Promise<string | null> {
  const result = await classroom<{ profile: UserProfile }>("saveProfile", { profile });
  if (!result.ok) return result.error;
  writeCache(userId, result.data.profile);
  set({ userId, status: "ready", profile: result.data.profile });
  return null;
}

/** The cached profile, for components that only need a hint (such as the preferred exam board). */
export function cachedProfile(userId: string | null | undefined): UserProfile | null {
  return userId ? readCache(userId) : null;
}
