"use client";
import { emptyFocus, heartbeat, normaliseFocus, settle, type FocusEvent, type FocusRecord } from "@/lib/study/focus";
import { readStudy, writeStudy } from "@/lib/study/store";

// The parts of the study timer that must outlive any one screen. They live at module level so that moving between study screens
// (each of which mounts its own dock) neither restarts the clock nor repeats a chime. The time itself is never held here: it is always
// worked out from the timestamps in the saved record (lib/study/focus.ts). The interval below only asks components to look at the clock.

export const focusName = "focus";
export const readFocus = (userId: string | null | undefined): FocusRecord => normaliseFocus(readStudy<unknown>(userId, focusName, emptyFocus));
export const writeFocus = (userId: string | null | undefined, record: FocusRecord) => writeStudy(userId, focusName, record);

// --- one shared clock tick ------------------------------------------------------------------------------------------------
const tickers = new Set<() => void>();
let interval = 0;
export function subscribeClock(listener: () => void): () => void {
  tickers.add(listener);
  if (!interval) interval = window.setInterval(() => { for (const tick of tickers) tick(); }, 1000);
  return () => { tickers.delete(listener); if (!tickers.size) { window.clearInterval(interval); interval = 0; } };
}

// --- what happened, said once ---------------------------------------------------------------------------------------------
export type FocusNotice = { key: string; text: string; live: boolean };
const listeners = new Set<(notice: FocusNotice) => void>();
const handled = new Set<string>();
export const onFocusNotice = (listener: (notice: FocusNotice) => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const noticeText = (event: FocusEvent): string => event.type === "focusComplete"
  ? `Focus session finished: ${event.minutes} minutes counted. A ${event.next === "longBreak" ? "long break" : "break"} has started.`
  : event.type === "breakComplete" ? "Break over. Ready for your next focus session."
    : `Your timer was ended while you were away. ${event.minutes} ${event.minutes === 1 ? "minute was" : "minutes were"} counted.`;

function announce(events: readonly FocusEvent[], now: number, chime: boolean) {
  for (const event of events) {
    const key = `${event.type}:${event.at}`;
    if (handled.has(key)) continue;
    handled.add(key);
    const live = now - event.at < 30_000;
    if (live && chime && event.type !== "focusEnded") playChime();
    for (const listener of listeners) listener({ key, text: noticeText(event), live });
  }
}

const BEAT_MS = 15_000;

/**
 * Brings the saved timer up to date with the clock and writes it back if anything changed. Called every second by each open dock, on load,
 * and when the tab is shown or hidden. Safe to call from several docks at once: the record is read fresh each time and finished sessions are
 * logged once. `beat` records that the dock is open (at most every 15 seconds unless `force`), which is how an abandoned timer is told from a running one.
 */
export function reconcile(userId: string | null | undefined, now: number = Date.now(), force = false) {
  const before = readFocus(userId);
  const out = settle(before, now);
  let record = out.record;
  if (record.run?.running && (force || now - record.seenAt >= BEAT_MS)) record = heartbeat(record, now);
  if (record !== before) writeFocus(userId, record);
  announce(out.events, now, record.settings.chime);
}

// --- the chime ------------------------------------------------------------------------------------------------------------
let audio: AudioContext | null = null;

/** Browsers only allow sound after the student has touched the page, so this is called from a press (turning the chime on, or any press in the dock). */
export function unlockAudio(): boolean {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return false;
    audio ??= new Context();
    if (audio.state === "suspended") void audio.resume();
    return true;
  } catch { return false; }
}

/** Two soft notes, quiet and short. Made with Web Audio: nothing is downloaded. */
export function playChime() {
  if (!unlockAudio() || !audio) return;
  const context = audio, start = context.currentTime;
  [[659.25, 0], [880, 0.24]].forEach(([frequency, delay]) => {
    const oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + delay);
    gain.gain.exponentialRampToValueAtTime(0.05, start + delay + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.9);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + delay);
    oscillator.stop(start + delay + 1);
  });
}

// --- the tab title --------------------------------------------------------------------------------------------------------
type TitleState = { base: string; applied: string | null };
let titleState: TitleState = { base: "", applied: null };
export const getTitleState = () => titleState;
export const setTitleState = (state: TitleState) => { titleState = state; };
