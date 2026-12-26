"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStudyStore } from "@/lib/study/store";
import { changeSettings, emptyFocus, focusView, nextTitle, normaliseFocus, pauseRun, resumeRun, startRun, stopRun, summarise, titlePrefix, type FocusRecord, type TimerSettings } from "@/lib/study/focus";
import { focusName, onFocusNotice, reconcile, getTitleState, setTitleState, subscribeClock } from "./focusRuntime";

/**
 * The study timer for one student: its state, today's and the week's totals, and the actions. While a run exists it checks the clock once a
 * second (to redraw, to finish sessions and to keep the tab title current); the time shown is always computed from saved timestamps.
 */
export function useFocus(userId: string | null | undefined) {
  const [raw, setRaw] = useStudyStore<FocusRecord>(userId, focusName, emptyFocus);
  const record = useMemo(() => normaliseFocus(raw), [raw]);
  const active = record.run !== null;
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState("");

  // On load and when the tab is shown again: settle anything that finished or was abandoned while this page was not looking.
  useEffect(() => {
    reconcile(userId);
    setNow(Date.now());
    const onVisible = () => { reconcile(userId, Date.now(), true); setNow(Date.now()); };
    const onLeave = () => reconcile(userId, Date.now(), true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", onLeave);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("pagehide", onLeave); };
  }, [userId]);

  useEffect(() => onFocusNotice((item) => setNotice(item.text)), []);

  useEffect(() => {
    if (!active) return;
    return subscribeClock(() => { const time = Date.now(); reconcile(userId, time); setNow(time); });
  }, [active, userId]);

  const view = focusView(record, now);
  const summary = useMemo(() => summarise(record, now), [record, now]);

  // The time left in the tab title. The original title is put back when the timer ends or the dock goes away.
  const prefix = titlePrefix(view);
  useEffect(() => {
    const out = nextTitle(document.title, getTitleState(), prefix);
    setTitleState(out.state);
    if (document.title !== out.title) document.title = out.title;
  }, [prefix]);
  useEffect(() => () => {
    const out = nextTitle(document.title, getTitleState(), null);
    setTitleState(out.state);
    document.title = out.title;
  }, []);

  const apply = useCallback((fn: (record: FocusRecord, time: number) => FocusRecord) => {
    const time = Date.now();
    setRaw((previous) => fn(normaliseFocus(previous), time));
    setNow(time);
  }, [setRaw]);

  return {
    record, view, summary, now, notice,
    start: useCallback(() => { setNotice(""); apply((current, time) => startRun(current, time)); }, [apply]),
    pause: useCallback(() => apply((current, time) => pauseRun(current, time)), [apply]),
    resume: useCallback(() => apply((current, time) => resumeRun(current, time)), [apply]),
    stop: useCallback(() => { setNotice(""); apply((current, time) => stopRun(current, time).record); }, [apply]),
    settings: useCallback((patch: Partial<TimerSettings>) => setRaw((previous) => changeSettings(normaliseFocus(previous), patch)), [setRaw]),
  };
}
