// The study timer. Pure logic, no React or DOM, so it is unit-tested (tests/study-focus.test.ts).
//
// Time is never counted by a ticking counter. A run stores when it started (and how much time had passed before the last
// pause); the time left is always worked out from the clock. So the timer keeps counting when the student moves between study
// screens or reloads the page, and a run that the browser was closed on is settled from timestamps when the dock next opens.
//
// A student who closes the browser mid-session and comes back hours later has not studied for hours. The dock saves a
// "last seen" time while it is open; if the run was running and the dock was not seen for more than AWAY_LIMIT_MS, the run is ended
// at the last time it was seen and only that time is counted.

import { dayKey, dayKeyBack } from "./dates";

export const MIN_FOCUS = 10;
export const MAX_FOCUS = 60;
/** A focus run shorter than this is not logged as a session. */
export const MIN_LOGGED_MS = 60_000;
/** A running timer whose dock has not been seen for this long was abandoned, not studied through. */
export const AWAY_LIMIT_MS = 10 * 60_000;
/** A paused timer left this long is ended. */
export const PAUSE_LIMIT_MS = 6 * 3_600_000;
const KEEP_DAYS = 60;

export type TimerSettings = { focusMinutes: number; breakMinutes: number; longBreakMinutes: number; sessionsBeforeLong: number; /** A quiet chime when a session ends. Off until the student turns it on. */ chime: boolean };
export const defaultSettings: TimerSettings = { focusMinutes: 25, breakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLong: 4, chime: false };

const whole = (value: unknown, min: number, max: number, fallback: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

/** Keeps every setting inside its limits: focus 10 to 60 minutes, short break 1 to 30, long break 5 to 60. */
export function clampSettings(input: Partial<TimerSettings> | null | undefined): TimerSettings {
  return {
    focusMinutes: whole(input?.focusMinutes, MIN_FOCUS, MAX_FOCUS, defaultSettings.focusMinutes),
    breakMinutes: whole(input?.breakMinutes, 1, 30, defaultSettings.breakMinutes),
    longBreakMinutes: whole(input?.longBreakMinutes, 5, 60, defaultSettings.longBreakMinutes),
    sessionsBeforeLong: whole(input?.sessionsBeforeLong, 2, 8, defaultSettings.sessionsBeforeLong),
    chime: input?.chime === true,
  };
}

export type Phase = "focus" | "break" | "longBreak";
export type Run = {
  phase: Phase;
  plannedMs: number;
  /** When it last started or resumed running. */
  startedAt: number;
  /** Milliseconds that had passed before startedAt (time before the last pause). */
  elapsedBefore: number;
  running: boolean;
  pausedAt: number | null;
};
export type DayTotal = { ms: number; sessions: number };
export type FocusRecord = {
  v: 1;
  settings: TimerSettings;
  run: Run | null;
  /** Focus sessions finished since the last long break. */
  cycle: number;
  /** The last time a dock was open and saw this record. */
  seenAt: number;
  /** Focus time per local day, "YYYY-MM-DD". A session is counted on the day it ended. */
  days: Record<string, DayTotal>;
};
export const emptyFocus: FocusRecord = { v: 1, settings: defaultSettings, run: null, cycle: 0, seenAt: 0, days: {} };

/** Reads a saved record, falling back to an empty one for anything damaged. */
export function normaliseFocus(raw: unknown): FocusRecord {
  if (!raw || typeof raw !== "object") return emptyFocus;
  const item = raw as Partial<FocusRecord>;
  const days: Record<string, DayTotal> = {};
  if (item.days && typeof item.days === "object") {
    for (const [key, value] of Object.entries(item.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && value && Number.isFinite(value.ms) && Number.isFinite(value.sessions) && value.ms >= 0 && value.sessions >= 0) days[key] = { ms: value.ms, sessions: value.sessions };
    }
  }
  const run = item.run && typeof item.run === "object" && ["focus", "break", "longBreak"].includes(item.run.phase) && [item.run.plannedMs, item.run.startedAt, item.run.elapsedBefore].every((value) => typeof value === "number" && Number.isFinite(value)) && item.run.plannedMs > 0
    ? { phase: item.run.phase, plannedMs: item.run.plannedMs, startedAt: item.run.startedAt, elapsedBefore: Math.max(0, item.run.elapsedBefore), running: item.run.running === true, pausedAt: typeof item.run.pausedAt === "number" ? item.run.pausedAt : null }
    : null;
  return { v: 1, settings: clampSettings(item.settings), run, cycle: whole(item.cycle, 0, 100, 0), seenAt: typeof item.seenAt === "number" && Number.isFinite(item.seenAt) ? item.seenAt : 0, days };
}

const minutesMs = (minutes: number) => minutes * 60_000;
export const plannedMsFor = (settings: TimerSettings, phase: Phase) => minutesMs(phase === "focus" ? settings.focusMinutes : phase === "break" ? settings.breakMinutes : settings.longBreakMinutes);

/** Milliseconds of this run that have passed at `now`. */
export const elapsedOf = (run: Run, now: number) => run.elapsedBefore + (run.running ? Math.max(0, now - run.startedAt) : 0);

export type FocusView = {
  status: "idle" | "running" | "paused";
  phase: Phase | null;
  plannedMs: number;
  elapsedMs: number;
  remainingMs: number;
  /** 0 to 1. */
  progress: number;
};

/** What the dock shows at `now`. An idle timer shows the next focus session in full. */
export function focusView(record: FocusRecord, now: number): FocusView {
  const run = record.run;
  if (!run) { const planned = plannedMsFor(record.settings, "focus"); return { status: "idle", phase: null, plannedMs: planned, elapsedMs: 0, remainingMs: planned, progress: 0 }; }
  const elapsed = Math.min(run.plannedMs, elapsedOf(run, now));
  return { status: run.running ? "running" : "paused", phase: run.phase, plannedMs: run.plannedMs, elapsedMs: elapsed, remainingMs: run.plannedMs - elapsed, progress: elapsed / run.plannedMs };
}

function logged(days: Record<string, DayTotal>, endedAt: number, ms: number): Record<string, DayTotal> {
  if (ms < MIN_LOGGED_MS) return days;
  const key = dayKey(endedAt), before = days[key] ?? { ms: 0, sessions: 0 };
  const next = { ...days, [key]: { ms: before.ms + ms, sessions: before.sessions + 1 } };
  const keep = Object.keys(next).sort().slice(-KEEP_DAYS);
  return Object.fromEntries(keep.map((key2) => [key2, next[key2]]));
}

export const startRun = (record: FocusRecord, now: number, phase: Phase = "focus"): FocusRecord =>
  ({ ...record, run: { phase, plannedMs: plannedMsFor(record.settings, phase), startedAt: now, elapsedBefore: 0, running: true, pausedAt: null }, seenAt: now });

export function pauseRun(record: FocusRecord, now: number): FocusRecord {
  const run = record.run;
  if (!run || !run.running) return record;
  return { ...record, run: { ...run, elapsedBefore: elapsedOf(run, now), running: false, pausedAt: now, startedAt: now }, seenAt: now };
}

export function resumeRun(record: FocusRecord, now: number): FocusRecord {
  const run = record.run;
  if (!run || run.running) return record;
  return { ...record, run: { ...run, startedAt: now, running: true, pausedAt: null }, seenAt: now };
}

/** Ends the run now. A focus run of a minute or more is logged for the time that passed. A break just ends. */
export function stopRun(record: FocusRecord, now: number): { record: FocusRecord; loggedMs: number } {
  const run = record.run;
  if (!run) return { record, loggedMs: 0 };
  const ms = run.phase === "focus" ? Math.min(run.plannedMs, elapsedOf(run, now)) : 0;
  return { record: { ...record, run: null, days: logged(record.days, now, ms), seenAt: now }, loggedMs: ms >= MIN_LOGGED_MS ? ms : 0 };
}

/** The dock was open at `now`. */
export const heartbeat = (record: FocusRecord, now: number): FocusRecord => record.seenAt === now ? record : { ...record, seenAt: now };

export const changeSettings = (record: FocusRecord, patch: Partial<TimerSettings>): FocusRecord => ({ ...record, settings: clampSettings({ ...record.settings, ...patch }) });

export type FocusEvent =
  | { type: "focusComplete"; at: number; minutes: number; next: "break" | "longBreak" }
  | { type: "breakComplete"; at: number }
  /** A focus run that ended early because the dock was not seen for a while, or the timer was left paused. */
  | { type: "focusEnded"; at: number; minutes: number };

/**
 * Brings the record up to date with the clock: a run that has used all its time is finished (a focus session is logged and the
 * right break starts from the moment the focus ended), and a run that was abandoned is ended at the last time it was seen.
 * Safe to call at any moment, and again: it returns the same record when there is nothing to do.
 */
export function settle(record: FocusRecord, now: number): { record: FocusRecord; events: FocusEvent[] } {
  let run = record.run;
  if (!run) return { record, events: [] };
  const events: FocusEvent[] = [];
  let cycle = record.cycle, days = record.days;
  const away = run.running && record.seenAt > 0 && now - record.seenAt > AWAY_LIMIT_MS;
  // Time after the last sighting cannot be trusted when the run was abandoned.
  const limit = away ? Math.max(record.seenAt, run.startedAt) : now;

  for (let guard = 0; run && run.running && guard < 8; guard += 1) {
    if (elapsedOf(run, limit) < run.plannedMs) break;
    const endedAt: number = run.startedAt + (run.plannedMs - run.elapsedBefore);
    if (run.phase === "focus") {
      days = logged(days, endedAt, run.plannedMs);
      cycle += 1;
      const next = cycle >= record.settings.sessionsBeforeLong ? "longBreak" : "break";
      if (next === "longBreak") cycle = 0;
      events.push({ type: "focusComplete", at: endedAt, minutes: Math.round(run.plannedMs / 60_000), next });
      run = { phase: next, plannedMs: plannedMsFor(record.settings, next), startedAt: endedAt, elapsedBefore: 0, running: true, pausedAt: null };
    } else {
      events.push({ type: "breakComplete", at: endedAt });
      run = null;
    }
  }
  if (run && away && run.running) {
    const ms = elapsedOf(run, limit);
    if (run.phase === "focus") { days = logged(days, limit, ms); if (ms >= MIN_LOGGED_MS) events.push({ type: "focusEnded", at: limit, minutes: Math.round(ms / 60_000) }); }
    run = null;
  } else if (run && !run.running && run.pausedAt !== null && now - run.pausedAt > PAUSE_LIMIT_MS) {
    const ms = Math.min(run.plannedMs, run.elapsedBefore);
    if (run.phase === "focus") { days = logged(days, run.pausedAt, ms); if (ms >= MIN_LOGGED_MS) events.push({ type: "focusEnded", at: run.pausedAt, minutes: Math.round(ms / 60_000) }); }
    run = null;
  }
  if (run === record.run && events.length === 0) return { record, events };
  return { record: { ...record, run, cycle, days }, events };
}

export type FocusSummary = { todayMs: number; todaySessions: number; weekMs: number; weekSessions: number };

/** Today's focus time and the seven days up to and including today, from the real log. */
export function summarise(record: FocusRecord, now: number): FocusSummary {
  const today = record.days[dayKey(now)] ?? { ms: 0, sessions: 0 };
  let weekMs = 0, weekSessions = 0;
  for (let back = 0; back < 7; back += 1) {
    const day = record.days[dayKeyBack(now, back)];
    if (day) { weekMs += day.ms; weekSessions += day.sessions; }
  }
  return { todayMs: today.ms, todaySessions: today.sessions, weekMs, weekSessions };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "75 minutes", or "2 h 5 min" once it is two hours or more. */
export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 120) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export const describeToday = (summary: FocusSummary) => summary.todaySessions === 0 ? "No focus sessions finished yet today." : `Today: ${formatDuration(summary.todayMs)} across ${plural(summary.todaySessions, "session")}.`;
export const describeWeek = (summary: FocusSummary) => summary.weekSessions === 0 ? "Nothing in the last 7 days yet." : `Last 7 days: ${formatDuration(summary.weekMs)} across ${plural(summary.weekSessions, "session")}.`;

/** "24:13". Rounds the seconds up, so the display reaches 0:00 only when the time is up. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000)), minutes = Math.floor(total / 60), seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export const phaseLabel = (phase: Phase | null) => phase === "break" ? "Break" : phase === "longBreak" ? "Long break" : "Focus";

/** The text put in front of the page title while a timer runs, or null when there is none. */
export const titlePrefix = (view: FocusView): string | null => view.status === "idle" ? null : `${formatClock(view.remainingMs)} ${phaseLabel(view.phase)}${view.status === "paused" ? " (paused)" : ""}`;

/**
 * The page title with the time left in front of it. `state` remembers the original title and what was last set, so a title that
 * the page changes itself (moving to another screen) is picked up as the new original rather than overwritten.
 */
export function nextTitle(current: string, state: { base: string; applied: string | null }, prefix: string | null): { title: string; state: { base: string; applied: string | null } } {
  const base = state.applied !== null && current === state.applied ? state.base : current;
  if (prefix === null) return { title: base, state: { base, applied: null } };
  const title = `${prefix} · ${base}`;
  return { title, state: { base, applied: title } };
}
