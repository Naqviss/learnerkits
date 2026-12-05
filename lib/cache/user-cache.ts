// Per-user, last-known copies of signed-in data (dashboard state, mock history, plan) kept in
// localStorage, so pages render instantly from the last visit and refresh in the background
// (stale-while-revalidate). Everything here is removed on sign-out (clearUserCaches).

const prefix = "learnerkits-cache:";
const key = (userId: string, name: string) => `${prefix}${userId}:${name}`;

/** The cached value, or null when missing, older than maxAgeMs, or storage is blocked. */
export function readUserCache<T>(userId: string | null | undefined, name: string, maxAgeMs = 7 * 24 * 3600_000): T | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key(userId, name));
    if (!raw) return null;
    const { at, value } = JSON.parse(raw) as { at: number; value: T };
    return Date.now() - at <= maxAgeMs ? value : null;
  } catch { return null; }
}

export function writeUserCache(userId: string | null | undefined, name: string, value: unknown) {
  if (!userId || typeof window === "undefined") return;
  try { localStorage.setItem(key(userId, name), JSON.stringify({ at: Date.now(), value })); } catch { /* quota or blocked: skip */ }
}

/** Removes every per-user cache on this device (called on sign-out). */
export function clearUserCaches() {
  if (typeof window === "undefined") return;
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i);
      if (name && (name.startsWith(prefix) || name.startsWith("learnerkits-profile:"))) doomed.push(name);
    }
    for (const name of doomed) localStorage.removeItem(name);
  } catch { /* blocked storage */ }
}
