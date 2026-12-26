"use client";

import { getAuthClient } from "@/lib/auth/client";
import {
  MISSION_IDS, newId, onNotebookChange, readMeasurements, readMissions, writeNotebook,
  type Measurement, type Measurements, type MissionId, type MissionState, type Missions, type NotebookChange,
} from "./notebook";

// Mirrors the on-device notebook to the account's rows in `simulation_measurements` and
// `simulation_mission_progress` (the same tables and row-level security the website uses).
// The device copy is what the screens read, so the notebook keeps working offline; changes made
// offline are merged the next time the app signs in, starts or comes back online.

const OWNER = "learnerkits-sync-user-v1";
const DELETES = "learnerkits-sync-deletes-v1";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SyncStatus = "idle" | "syncing" | "synced" | "error";
let status: SyncStatus = "idle";
const statusListeners = new Set<() => void>();
const setStatus = (next: SyncStatus) => { status = next; statusListeners.forEach((l) => l()); };
export const syncStatus = () => status;
export function subscribeSyncStatus(listener: () => void) { statusListeners.add(listener); return () => { statusListeners.delete(listener); }; }

const readList = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };
const writeList = (key: string, list: string[]) => { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* ignore */ } };

type MeasurementRow = { id: string; simulation_slug: string; title: string; conditions: string; observation: string; created_at: string };
type MissionRow = { simulation_slug: string; mission_id: MissionId; completed: boolean; evidence: string; updated_at: string };

const measurementRow = (userId: string, slug: string, m: Measurement) => ({
  id: m.id, user_id: userId, simulation_slug: slug.slice(0, 100), title: m.title.slice(0, 120) || "Trial",
  conditions: m.conditions.slice(0, 1000), observation: m.observation.slice(0, 2000), created_at: m.at,
});
const missionRow = (userId: string, slug: string, id: MissionId, s: MissionState) => ({
  user_id: userId, simulation_slug: slug.slice(0, 100), mission_id: id, completed: s.completed,
  evidence: s.evidence.slice(0, 2000), updated_at: s.updated ?? new Date().toISOString(),
});

/** Merges the device notebook with the account's, in both directions. */
export async function syncNotebook(userId: string) {
  setStatus("syncing");
  try {
    // A different account's notebook must never leak into this one.
    const owner = localStorage.getItem(OWNER);
    if (owner && owner !== userId) { writeNotebook({}, {}); writeList(DELETES, []); }
    localStorage.setItem(OWNER, userId);

    const client = await getAuthClient();
    const [{ data: cloudM, error: e1 }, { data: cloudP, error: e2 }] = await Promise.all([
      client.from("simulation_measurements").select("id,simulation_slug,title,conditions,observation,created_at").order("created_at", { ascending: false }).limit(5000),
      client.from("simulation_mission_progress").select("simulation_slug,mission_id,completed,evidence,updated_at").limit(5000),
    ]);
    if (e1 || e2) throw e1 ?? e2;

    // Deletions made while offline.
    const pending = new Set(readList(DELETES));
    if (pending.size) {
      const { error } = await client.from("simulation_measurements").delete().in("id", [...pending]);
      if (error) throw error;
      writeList(DELETES, []);
    }

    // Trials: union by id. Older trials saved before sign-in get a UUID so the account can hold them.
    const localM = readMeasurements();
    const measurements: Measurements = {};
    const seen = new Set<string>();
    const upload: ReturnType<typeof measurementRow>[] = [];
    const cloudIds = new Set<string>();
    for (const row of (cloudM ?? []) as MeasurementRow[]) {
      cloudIds.add(row.id);
      if (pending.has(row.id)) continue;
      (measurements[row.simulation_slug] ??= []).push({ id: row.id, title: row.title, conditions: row.conditions, observation: row.observation, at: row.created_at });
      seen.add(row.id);
    }
    for (const [slug, list] of Object.entries(localM)) for (const m of list) {
      if (seen.has(m.id) || pending.has(m.id)) continue;
      const record = uuid.test(m.id) ? m : { ...m, id: newId() };
      (measurements[slug] ??= []).push(record);
      if (!cloudIds.has(record.id)) upload.push(measurementRow(userId, slug, record));
    }
    for (const list of Object.values(measurements)) list.sort((a, b) => b.at.localeCompare(a.at));
    if (upload.length) { const { error } = await client.from("simulation_measurements").upsert(upload, { onConflict: "id" }); if (error) throw error; }

    // Missions: the most recent edit of each step wins.
    const localP = readMissions();
    const missions: Missions = {};
    const push: ReturnType<typeof missionRow>[] = [];
    const cloudKey = new Map<string, MissionRow>();
    for (const row of (cloudP ?? []) as MissionRow[]) cloudKey.set(`${row.simulation_slug}|${row.mission_id}`, row);
    const slugs = new Set([...Object.keys(localP), ...[...cloudKey.values()].map((r) => r.simulation_slug)]);
    for (const slug of slugs) for (const id of MISSION_IDS) {
      const local = localP[slug]?.[id], cloud = cloudKey.get(`${slug}|${id}`);
      let pick: MissionState | undefined;
      if (local && (!cloud || (local.updated ?? "") > cloud.updated_at)) {
        pick = { ...local, updated: local.updated ?? new Date().toISOString() };
        if (local.completed || local.evidence) push.push(missionRow(userId, slug, id, pick));
      } else if (cloud) pick = { completedAt: cloud.completed && local?.completed ? local.completedAt ?? local.updated : undefined, completed: cloud.completed, evidence: cloud.evidence, updated: cloud.updated_at };
      if (pick) (missions[slug] ??= {})[id] = pick;
    }
    if (push.length) { const { error } = await client.from("simulation_mission_progress").upsert(push, { onConflict: "user_id,simulation_slug,mission_id" }); if (error) throw error; }

    writeNotebook(missions, measurements);
    setStatus("synced");
  } catch {
    setStatus("error");
  }
}

async function pushChange(userId: string, change: NotebookChange) {
  try {
    const client = await getAuthClient();
    if (change.kind === "add") {
      const { error } = await client.from("simulation_measurements").upsert(measurementRow(userId, change.slug, change.record), { onConflict: "id" });
      if (error) throw error;
    } else if (change.kind === "remove") {
      const { error } = await client.from("simulation_measurements").delete().eq("id", change.id);
      if (error) throw error;
    } else {
      const { error } = await client.from("simulation_mission_progress").upsert(missionRow(userId, change.slug, change.id, change.state), { onConflict: "user_id,simulation_slug,mission_id" });
      if (error) throw error;
    }
    setStatus("synced");
  } catch {
    // Offline or rejected: remember deletions, and let the next full sync resend the rest.
    if (change.kind === "remove") writeList(DELETES, [...new Set([...readList(DELETES), change.id])]);
    setStatus("error");
  }
}

// Mission text changes on every key press, so writes for the same step are sent after a pause.
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Starts mirroring edits for this account. Returns a function that stops. */
export function startSync(userId: string) {
  void syncNotebook(userId);
  const stop = onNotebookChange((change) => {
    if (change.kind !== "mission") { void pushChange(userId, change); return; }
    const key = `${change.slug}|${change.id}`;
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => { timers.delete(key); void pushChange(userId, change); }, 800));
  });
  const online = () => void syncNotebook(userId);
  window.addEventListener("online", online);
  return () => { stop(); window.removeEventListener("online", online); };
}
