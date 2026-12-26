import { describe, expect, it } from "vitest";
import {
  AWAY_LIMIT_MS, PAUSE_LIMIT_MS, changeSettings, clampSettings, defaultSettings, describeToday, describeWeek, elapsedOf, emptyFocus, focusView, formatClock, formatDuration, heartbeat,
  nextTitle, normaliseFocus, pauseRun, resumeRun, settle, startRun, stopRun, summarise, titlePrefix, type FocusRecord,
} from "@/lib/study/focus";

const MIN = 60_000;
const at = (y: number, m: number, d: number, h = 9, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s).getTime();
const t0 = at(2026, 12, 26, 9, 0);

/** A student who keeps the dock open: a heartbeat every 20 seconds up to `until`, then settle. */
function watch(record: FocusRecord, from: number, until: number) {
  let current = record;
  const events: ReturnType<typeof settle>["events"] = [];
  for (let now = from; now <= until; now += 20_000) {
    current = heartbeat(current, now);
    const out = settle(current, now);
    current = out.record; events.push(...out.events);
  }
  return { record: current, events };
}

describe("settings", () => {
  it("defaults to 25 and 5 with the chime off", () => {
    expect(defaultSettings).toMatchObject({ focusMinutes: 25, breakMinutes: 5, chime: false });
    expect(emptyFocus.settings).toEqual(defaultSettings);
  });
  it("keeps focus length between 10 and 60 minutes", () => {
    expect(clampSettings({ focusMinutes: 5 }).focusMinutes).toBe(10);
    expect(clampSettings({ focusMinutes: 90 }).focusMinutes).toBe(60);
    expect(clampSettings({ focusMinutes: 42.4 }).focusMinutes).toBe(42);
    expect(clampSettings({ focusMinutes: Number.NaN }).focusMinutes).toBe(25);
    expect(clampSettings({ breakMinutes: 0, longBreakMinutes: 500 })).toMatchObject({ breakMinutes: 1, longBreakMinutes: 60 });
    expect(clampSettings({ chime: "yes" as unknown as boolean }).chime).toBe(false);
  });
  it("applies a changed length to the next session, not the one running", () => {
    const running = startRun(emptyFocus, t0);
    const changed = changeSettings(running, { focusMinutes: 50 });
    expect(changed.run!.plannedMs).toBe(25 * MIN);
    expect(startRun(changed, t0).run!.plannedMs).toBe(50 * MIN);
  });
});

describe("time comes from timestamps", () => {
  it("counts down from the clock, with no counter", () => {
    const running = startRun(emptyFocus, t0);
    expect(focusView(running, t0).remainingMs).toBe(25 * MIN);
    expect(focusView(running, t0 + 10 * MIN + 30_000)).toMatchObject({ status: "running", phase: "focus", remainingMs: 14 * MIN + 30_000 });
    expect(focusView(running, t0 + 10 * MIN).progress).toBeCloseTo(0.4);
  });
  it("is the same after a reload: the record alone gives the time left", () => {
    const saved = JSON.parse(JSON.stringify(startRun(emptyFocus, t0)));
    const reopened = normaliseFocus(saved);
    expect(focusView(reopened, t0 + 7 * MIN).remainingMs).toBe(18 * MIN);
  });
  it("stops the clock while paused and carries on from where it was", () => {
    let record = startRun(emptyFocus, t0);
    record = pauseRun(record, t0 + 10 * MIN);
    expect(focusView(record, t0 + 40 * MIN)).toMatchObject({ status: "paused", remainingMs: 15 * MIN });
    record = resumeRun(record, t0 + 40 * MIN);
    expect(focusView(record, t0 + 45 * MIN).remainingMs).toBe(10 * MIN);
    expect(elapsedOf(record.run!, t0 + 45 * MIN)).toBe(15 * MIN);
  });
  it("never goes backwards if the system clock does", () => {
    const record = startRun(emptyFocus, t0);
    expect(focusView(record, t0 - 5 * MIN).remainingMs).toBe(25 * MIN);
  });
  it("shows an idle timer as the next focus session in full", () => {
    expect(focusView(emptyFocus, t0)).toMatchObject({ status: "idle", phase: null, remainingMs: 25 * MIN, progress: 0 });
  });
});

describe("finishing a session", () => {
  it("logs the session and starts the break from the moment focus ended", () => {
    const out = watch(startRun(emptyFocus, t0), t0, t0 + 26 * MIN);
    expect(out.events).toEqual([{ type: "focusComplete", at: t0 + 25 * MIN, minutes: 25, next: "break" }]);
    expect(out.record.run).toMatchObject({ phase: "break", running: true, startedAt: t0 + 25 * MIN, plannedMs: 5 * MIN });
    expect(summarise(out.record, t0 + 26 * MIN)).toMatchObject({ todayMs: 25 * MIN, todaySessions: 1 });
    expect(out.record.cycle).toBe(1);
  });
  it("ends the break and goes idle", () => {
    const out = watch(startRun(emptyFocus, t0), t0, t0 + 31 * MIN);
    expect(out.events.map((event) => event.type)).toEqual(["focusComplete", "breakComplete"]);
    expect(out.record.run).toBeNull();
  });
  it("gives a long break after four sessions in a row", () => {
    let record = emptyFocus, now = t0;
    const kinds: string[] = [];
    for (let session = 0; session < 4; session += 1) {
      const out = watch(startRun(record, now), now, now + 25 * MIN + 20_000);
      kinds.push(...out.events.map((event) => event.type === "focusComplete" ? event.next : event.type));
      record = stopRun(out.record, now + 25 * MIN + 20_000).record; // skip the break
      now += 40 * MIN;
    }
    expect(kinds).toEqual(["break", "break", "break", "longBreak"]);
    expect(record.cycle).toBe(0);
  });
  it("settles a session that ended while the page was closed, once, with the full time counted", () => {
    // dock last seen 2 minutes after the start, page reloaded at minute 27: within the away limit, so the clock is trusted
    let record = startRun(emptyFocus, t0);
    record = heartbeat(record, t0 + 26 * MIN);
    const out = settle(record, t0 + 27 * MIN);
    expect(out.events[0]).toMatchObject({ type: "focusComplete", minutes: 25 });
    expect(summarise(out.record, t0 + 27 * MIN).todaySessions).toBe(1);
    const again = settle(out.record, t0 + 27 * MIN);
    expect(again.record).toBe(out.record);
    expect(again.events).toEqual([]);
  });
  it("is idempotent: a second dock settling the same moment adds nothing", () => {
    const first = settle(heartbeat(startRun(emptyFocus, t0), t0 + 25 * MIN), t0 + 25 * MIN + 1000);
    const second = settle(first.record, t0 + 25 * MIN + 1500);
    expect(second.events).toEqual([]);
    expect(summarise(second.record, t0 + 26 * MIN).todaySessions).toBe(1);
  });
});

describe("a student who left", () => {
  it("counts only up to the last time the dock was seen, not the hours since", () => {
    let record = startRun(emptyFocus, t0);
    record = heartbeat(record, t0 + 12 * MIN);
    const out = settle(record, t0 + 5 * 3_600_000);
    expect(out.record.run).toBeNull();
    expect(out.events).toEqual([{ type: "focusEnded", at: t0 + 12 * MIN, minutes: 12 }]);
    expect(summarise(out.record, t0 + 5 * 3_600_000)).toMatchObject({ todayMs: 12 * MIN, todaySessions: 1 });
  });
  it("trusts the clock for a short absence", () => {
    const record = heartbeat(startRun(emptyFocus, t0), t0 + 5 * MIN);
    const out = settle(record, t0 + 5 * MIN + AWAY_LIMIT_MS - 1000);
    expect(out.record.run).not.toBeNull();
    expect(out.events).toEqual([]);
  });
  it("does not log a session of under a minute", () => {
    const out = settle(heartbeat(startRun(emptyFocus, t0), t0 + 30_000), t0 + 3_600_000);
    expect(out.record.run).toBeNull();
    expect(out.record.days).toEqual({});
    expect(out.events).toEqual([]);
  });
  it("ends a timer that was left paused all day", () => {
    let record = startRun(emptyFocus, t0);
    record = pauseRun(record, t0 + 8 * MIN);
    expect(settle(record, t0 + 8 * MIN + PAUSE_LIMIT_MS - 1000).record.run).not.toBeNull();
    const out = settle(record, t0 + 8 * MIN + PAUSE_LIMIT_MS + 1000);
    expect(out.record.run).toBeNull();
    expect(summarise(out.record, t0 + 8 * MIN).todayMs).toBe(8 * MIN);
  });
});

describe("stopping early", () => {
  it("logs the time that passed", () => {
    const out = stopRun(startRun(emptyFocus, t0), t0 + 9 * MIN + 20_000);
    expect(out.loggedMs).toBe(9 * MIN + 20_000);
    expect(out.record.run).toBeNull();
    expect(summarise(out.record, t0 + 10 * MIN)).toMatchObject({ todayMs: 9 * MIN + 20_000, todaySessions: 1 });
  });
  it("logs nothing for a break or a blink", () => {
    expect(stopRun(startRun(emptyFocus, t0, "break"), t0 + 3 * MIN).loggedMs).toBe(0);
    expect(summarise(stopRun(startRun(emptyFocus, t0), t0 + 20_000).record, t0).todaySessions).toBe(0);
  });
});

describe("daily totals", () => {
  it("says today: 75 minutes across 3 sessions, from real sessions", () => {
    let record = emptyFocus;
    for (const [hour, length] of [[9, 25], [10, 25], [11, 25]] as const) {
      record = changeSettings(record, { focusMinutes: length });
      const start = at(2026, 12, 26, hour, 0);
      record = watch(startRun(record, start), start, start + length * MIN + 20_000).record;
      record = stopRun(record, start + length * MIN + 20_000).record;
    }
    const summary = summarise(record, at(2026, 12, 26, 15));
    expect(summary).toMatchObject({ todayMs: 75 * MIN, todaySessions: 3 });
    expect(describeToday(summary)).toBe("Today: 75 minutes across 3 sessions.");
  });
  it("totals the last seven days and leaves older days out", () => {
    const record: FocusRecord = { ...emptyFocus, days: { "2026-12-26": { ms: 30 * MIN, sessions: 1 }, "2026-12-20": { ms: 60 * MIN, sessions: 2 }, "2026-12-19": { ms: 999 * MIN, sessions: 9 }, "2026-12-25": { ms: 25 * MIN, sessions: 1 } } };
    const summary = summarise(record, at(2026, 12, 26, 18));
    expect(summary).toEqual({ todayMs: 30 * MIN, todaySessions: 1, weekMs: 115 * MIN, weekSessions: 4 });
    expect(describeWeek(summary)).toBe("Last 7 days: 115 minutes across 4 sessions.");
  });
  it("counts a session on the day it ended, even across midnight", () => {
    const start = at(2026, 12, 26, 23, 50);
    const out = watch(startRun(emptyFocus, start), start, start + 26 * MIN);
    expect(summarise(out.record, at(2026, 12, 27, 0, 30))).toMatchObject({ todaySessions: 1 });
    expect(summarise(out.record, at(2026, 12, 26, 23, 55)).todaySessions).toBe(0);
  });
  it("speaks plainly when there is nothing yet", () => {
    expect(describeToday(summarise(emptyFocus, t0))).toBe("No focus sessions finished yet today.");
    expect(describeWeek(summarise(emptyFocus, t0))).toBe("Nothing in the last 7 days yet.");
  });
  it("formats durations", () => {
    expect(formatDuration(MIN)).toBe("1 minute");
    expect(formatDuration(75 * MIN)).toBe("75 minutes");
    expect(formatDuration(125 * MIN)).toBe("2 h 5 min");
    expect(formatDuration(180 * MIN)).toBe("3 h");
  });
});

describe("damaged records", () => {
  it("fall back to a working timer", () => {
    expect(normaliseFocus(null)).toEqual(emptyFocus);
    expect(normaliseFocus("x")).toEqual(emptyFocus);
    const record = normaliseFocus({ settings: { focusMinutes: 999 }, run: { phase: "nap", plannedMs: 5 }, days: { today: { ms: 1, sessions: 1 }, "2026-12-26": { ms: -4, sessions: 1 }, "2026-12-25": { ms: 5 * MIN, sessions: 1 } }, cycle: "many" });
    expect(record.settings.focusMinutes).toBe(60);
    expect(record.run).toBeNull();
    expect(record.days).toEqual({ "2026-12-25": { ms: 5 * MIN, sessions: 1 } });
    expect(record.cycle).toBe(0);
  });
});

describe("the page title", () => {
  it("shows the time left, rounded up, and the phase", () => {
    expect(formatClock(24 * MIN + 13_200)).toBe("24:14");
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(-5)).toBe("0:00");
    const view = focusView(startRun(emptyFocus, t0), t0 + 10 * MIN);
    expect(titlePrefix(view)).toBe("15:00 Focus");
    expect(titlePrefix(focusView(pauseRun(startRun(emptyFocus, t0), t0 + MIN), t0 + 2 * MIN))).toBe("24:00 Focus (paused)");
    expect(titlePrefix(focusView(startRun(emptyFocus, t0, "longBreak"), t0))).toBe("15:00 Long break");
    expect(titlePrefix(focusView(emptyFocus, t0))).toBeNull();
  });
  it("puts the time in front, restores the title, and notices a title the page changed itself", () => {
    let state = { base: "", applied: null as string | null };
    let out = nextTitle("Exam Prep | LearnerKits", state, "24:59 Focus");
    expect(out.title).toBe("24:59 Focus · Exam Prep | LearnerKits");
    out = nextTitle(out.title, out.state, "24:58 Focus");
    expect(out.title).toBe("24:58 Focus · Exam Prep | LearnerKits");
    state = out.state;
    out = nextTitle("Moles | LearnerKits", state, "24:57 Focus");
    expect(out.title).toBe("24:57 Focus · Moles | LearnerKits");
    out = nextTitle(out.title, out.state, null);
    expect(out.title).toBe("Moles | LearnerKits");
    expect(out.state.applied).toBeNull();
  });
});
