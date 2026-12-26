"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getAuthClient } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/session";
import { getBillingConfig, premiumEnabled } from "@/lib/billing/premium";
import { cleanEntitlementRows, studyEntitlementColumns, type StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import { readUserCache, writeUserCache } from "@/lib/cache/user-cache";

// A student's Exam Prep purchases (subject passes and packages), read from public.study_entitlements. Row-level security limits the read
// to their own rows, and the Paddle webhook is the only thing that writes them (lib/billing/study.ts). Until billing is switched on
// (premiumEnabled) nothing is requested at all, so the site works before the table exists.

/** `mode` is the Paddle environment the rows came from, so rows remembered from the test account are never shown once the site is live. */
type Snapshot = { userId: string | null; rows: StudyEntitlementRow[]; ready: boolean; mode: string | null };
let current: Snapshot = { userId: null, rows: [], ready: false, mode: null };
const serverCurrent = current;
const listeners = new Set<() => void>();
let inflight: string | null = null;
// Reads can overlap (the page and the return banner both ask). A read that started later always wins over one that started earlier.
let started = 0;
let published = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: Snapshot) {
  current = next;
  for (const listener of listeners) listener();
}

/** Reads the signed-in student's purchases from the active Paddle environment (sandbox purchases never count in live). */
export async function refreshEntitlements(userId: string): Promise<StudyEntitlementRow[]> {
  inflight = userId;
  const mine = ++started;
  let rows: StudyEntitlementRow[] | null = null;
  let mode: string | null = null;
  try {
    const config = await getBillingConfig();
    if (!config) throw new Error("billing config unavailable");
    mode = config.mode;
    const client = await getAuthClient();
    const { data, error } = await client.from("study_entitlements").select(studyEntitlementColumns).eq("user_id", userId).eq("environment", config.mode);
    if (error) throw error;
    rows = cleanEntitlementRows(data);
    writeUserCache(userId, "studyEntitlements", { mode: config.mode, rows });
  } catch { /* offline or table missing: keep what was shown, so a paying student is not locked out by a bad connection */ }
  if (mine > published) {
    published = mine;
    const known = current.userId === userId ? current : null;
    // After a switch between the test and live accounts, what was remembered belongs to the other one.
    const sameWorld = known && (!mode || !known.mode || known.mode === mode);
    publish({ userId, rows: rows ?? (sameWorld ? known.rows : []), ready: true, mode: rows ? mode : (sameWorld ? known.mode : null) });
  }
  if (inflight === userId && mine === started) inflight = null;
  return rows ?? (current.userId === userId ? current.rows : []);
}

export type StudyEntitlements = {
  /** "loading" while the account or the purchases are still being read. Nothing paid should render yet. */
  status: "loading" | "ready";
  rows: StudyEntitlementRow[];
  /** Reads the purchases again, e.g. while waiting for the webhook after a payment. */
  refresh: () => Promise<StudyEntitlementRow[]>;
};

const none: StudyEntitlementRow[] = [];

export function useStudyEntitlements(): StudyEntitlements {
  const auth = useAuth();
  const snapshot = useSyncExternalStore(subscribe, () => current, () => serverCurrent);
  const userId = auth.session?.user.id ?? null;
  useEffect(() => {
    if (!premiumEnabled || auth.status !== "signedIn" || !userId || current.userId === userId || inflight === userId) return;
    // Show what was known a day ago at once; the read below corrects it.
    const remembered = readUserCache<{ mode?: unknown; rows?: unknown }>(userId, "studyEntitlements", 24 * 3600_000);
    if (remembered && typeof remembered === "object") publish({ userId, rows: cleanEntitlementRows(remembered.rows), ready: true, mode: typeof remembered.mode === "string" ? remembered.mode : null });
    void refreshEntitlements(userId);
  }, [auth.status, userId]);
  const refresh = useCallback(() => (userId ? refreshEntitlements(userId) : Promise.resolve(none)), [userId]);
  if (!premiumEnabled) return { status: "ready", rows: none, refresh };
  if (auth.status === "loading") return { status: "loading", rows: none, refresh };
  if (auth.status === "signedOut") return { status: "ready", rows: none, refresh };
  const ready = snapshot.userId === userId && snapshot.ready;
  return { status: ready ? "ready" : "loading", rows: ready ? snapshot.rows : none, refresh };
}
