"use client";

import { useSyncExternalStore } from "react";

// Missions and measurements are kept per simulation on this device. When someone is signed in,
// lib/app/sync.ts mirrors them to their account (the same tables as the website) through onNotebookChange.
const MEASUREMENTS = "learnerkits-notebook-measurements-v1";
const MISSIONS = "learnerkits-notebook-missions-v1";

export type Measurement = { id: string; title: string; conditions: string; observation: string; at: string };
export type Missions = Record<string, Partial<Record<MissionId, MissionState>>>;
export type Measurements = Record<string, Measurement[]>;
export type MissionId = "predict" | "compare" | "explain";
export type MissionState = { completed: boolean; evidence: string; completedAt?: string; updated?: string };
export type MissionDefinition = { id: MissionId; number: string; title: string; prompt: string; evidenceLabel: string };

export const MISSION_IDS: MissionId[] = ["predict", "compare", "explain"];

/** The same three steps for every simulation: predict, compare two trials, explain from evidence. */
export function missionDefinitions(title: string, outcome: string, concepts: string): MissionDefinition[] {
  const variables = concepts.split(" · ").filter(Boolean).slice(0, 3).join(", ");
  return [
    { id: "predict", number: "01", title: "Predict the outcome", prompt: `Before changing the controls in ${title}, write what you expect to happen and why.`, evidenceLabel: "My prediction" },
    { id: "compare", number: "02", title: "Run a controlled comparison", prompt: `Change one variable${variables ? ` (${variables})` : ""}, keep the others fixed, and compare two trials.`, evidenceLabel: "What changed between the trials?" },
    { id: "explain", number: "03", title: "Explain from evidence", prompt: `${outcome} Use a measurement or visible pattern from the simulation to explain your conclusion.`, evidenceLabel: "My evidence-based explanation" },
  ];
}

type Store<T> = { raw: string | null; value: T };
const listeners = new Set<() => void>();
const caches = new Map<string, Store<unknown>>();

function load<T extends object>(key: string): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked: behave as empty */ }
  const hit = caches.get(key) as Store<T> | undefined;
  if (hit && hit.raw === raw) return hit.value;
  let value = {} as T;
  try { const parsed = raw ? JSON.parse(raw) : {}; if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) value = parsed as T; } catch { /* ignore a damaged value */ }
  caches.set(key, { raw, value });
  return value;
}

function save(key: string, value: object) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === MEASUREMENTS || event.key === MISSIONS) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

export type NotebookChange =
  | { kind: "mission"; slug: string; id: MissionId; state: MissionState }
  | { kind: "add"; slug: string; record: Measurement }
  | { kind: "remove"; slug: string; id: string };
let changeHandler: ((change: NotebookChange) => void) | undefined;
/** Lets the sync layer see every local edit. Returns a function that stops listening. */
export function onNotebookChange(handler: (change: NotebookChange) => void) {
  changeHandler = handler;
  return () => { if (changeHandler === handler) changeHandler = undefined; };
}

export const readMissions = () => load<Missions>(MISSIONS);
export const readMeasurements = () => load<Measurements>(MEASUREMENTS);
/** Replaces the whole notebook (used by sync and sign-out; does not notify onNotebookChange). */
export function writeNotebook(missions: Missions, measurements: Measurements) {
  try { localStorage.setItem(MISSIONS, JSON.stringify(missions)); localStorage.setItem(MEASUREMENTS, JSON.stringify(measurements)); } catch { /* storage full or blocked */ }
  listeners.forEach((listener) => listener());
}
export const clearNotebook = () => writeNotebook({}, {});

const noMeasurements: Measurement[] = [];
const noMissions: Partial<Record<MissionId, MissionState>> = {};
const noAll: Record<string, never> = {};
const emptyMissionState: MissionState = { completed: false, evidence: "" };

export const useMeasurements = (slug: string) =>
  useSyncExternalStore(subscribe, () => load<Record<string, Measurement[]>>(MEASUREMENTS)[slug] ?? noMeasurements, () => noMeasurements);
export const useMissionProgress = (slug: string) =>
  useSyncExternalStore(subscribe, () => load<Record<string, Partial<Record<MissionId, MissionState>>>>(MISSIONS)[slug] ?? noMissions, () => noMissions);

/** Whole-notebook snapshots, for the counts on Home and in the Library. */
export const useAllMissions = () =>
  useSyncExternalStore(subscribe, () => load<Record<string, Partial<Record<MissionId, MissionState>>>>(MISSIONS), () => noAll);
export const useAllMeasurements = () =>
  useSyncExternalStore(subscribe, () => load<Record<string, Measurement[]>>(MEASUREMENTS), () => noAll);

export const missionState = (progress: Partial<Record<MissionId, MissionState>>, id: MissionId) => progress[id] ?? emptyMissionState;
export const completedMissions = (progress: Partial<Record<MissionId, MissionState>> | undefined) => MISSION_IDS.filter((id) => progress?.[id]?.completed).length;

export function setMission(slug: string, id: MissionId, next: MissionState) {
  const all = load<Missions>(MISSIONS);
  const state: MissionState = { completed: next.completed, evidence: next.evidence, updated: new Date().toISOString() };
  if (state.completed) {
    const previous = all[slug]?.[id];
    state.completedAt = previous?.completed ? previous.completedAt ?? previous.updated ?? state.updated : state.updated;
  }
  save(MISSIONS, { ...all, [slug]: { ...all[slug], [id]: state } });
  changeHandler?.({ kind: "mission", slug, id, state });
}

/** A UUID, so a trial has the same id on the device and in the account. */
export const newId = () => typeof crypto !== "undefined" && "randomUUID" in crypto
  ? crypto.randomUUID()
  : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === "x" ? r : (r & 3) | 8).toString(16); });

export function addMeasurement(slug: string, input: Pick<Measurement, "title" | "conditions" | "observation">) {
  const all = load<Measurements>(MEASUREMENTS);
  const record: Measurement = { id: newId(), ...input, at: new Date().toISOString() };
  save(MEASUREMENTS, { ...all, [slug]: [record, ...(all[slug] ?? [])] });
  changeHandler?.({ kind: "add", slug, record });
}

export function removeMeasurement(slug: string, id: string) {
  const all = load<Measurements>(MEASUREMENTS);
  save(MEASUREMENTS, { ...all, [slug]: (all[slug] ?? []).filter((item) => item.id !== id) });
  changeHandler?.({ kind: "remove", slug, id });
}

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
export function measurementsCsv(records: Measurement[]) {
  const rows = [["Trial", "Date", "Conditions", "Observation"], ...[...records].reverse().map((r, i) => [`${i + 1}: ${r.title}`, r.at.slice(0, 10), r.conditions, r.observation])];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function notebookStreak(missions: Missions, trials: Measurements, today = new Date()) {
  const days = new Set<string>();
  function add(timestamp?: string) {
    if (timestamp) days.add(new Date(timestamp).toDateString());
  }
  for (const progress of Object.values(missions)) {
    for (const mission of Object.values(progress)) {
      if (mission?.completed) add(mission.completedAt ?? mission.updated);
    }
  }
  for (const records of Object.values(trials)) for (const trial of records) add(trial.at);
  const cursor = new Date(today);
  const previousDay = () => cursor.setDate(cursor.getDate() - 1);
  if (!days.has(cursor.toDateString())) previousDay();
  let streak = 0;
  while (days.has(cursor.toDateString())) {
    streak++;
    previousDay();
  }
  return streak;
}
