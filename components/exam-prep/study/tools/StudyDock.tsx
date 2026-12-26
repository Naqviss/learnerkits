"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useStudyAccess } from "@/lib/study/access";
import { describeToday, describeWeek, formatClock, MAX_FOCUS, MIN_FOCUS, phaseLabel, plannedMsFor } from "@/lib/study/focus";
import { lowDataChanges, lowDataLimit, useLowData } from "@/lib/study/lowData";
import { playChime, unlockAudio } from "./focusRuntime";
import { useFocus } from "./useFocus";
import styles from "./tools.module.css";

/**
 * A small dock in the corner of every study screen: the focus timer and the low-data switch. Mount it once on each study screen with the signed-in
 * user's id. The timer keeps counting when the student moves between study screens, and nothing it records leaves this browser.
 */
export function StudyDock({ userId }: { userId: string | null }) {
  const access = useStudyAccess();
  const [open, setOpen] = useState(false);
  const focus = useFocus(userId);
  const [lowData, setLowData] = useLowData(userId);
  const panel = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const showTimer = access.can("focusTimer"), showLow = access.can("lowData");
  const { record, view } = focus;
  // Browsers only play sound after the student has touched the page. With the chime on, the first press or key anywhere unlocks it for this visit.
  const chime = record.settings.chime;
  useEffect(() => {
    if (!chime) return;
    const unlock = () => { unlockAudio(); };
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    return () => { document.removeEventListener("pointerdown", unlock); document.removeEventListener("keydown", unlock); };
  }, [chime]);
  if (!showTimer && !showLow) return null;

  const running = view.status !== "idle";
  const minutesLeft = Math.max(1, Math.ceil(view.remainingMs / 60_000));
  const label = running
    ? `Study tools. ${phaseLabel(view.phase)} timer ${view.status === "paused" ? "paused" : "running"}, about ${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"} left.`
    : "Study tools: focus timer and low-data mode.";

  return <div className={styles.dock}>
    <p className={styles.srOnly} role="status">{focus.notice}</p>
    <button ref={toggle} type="button" className={styles.dockToggle} aria-expanded={open} aria-controls={open ? panel : undefined} aria-label={label} onClick={() => setOpen(!open)}>
      <span aria-hidden="true">{running ? `${formatClock(view.remainingMs)} ${phaseLabel(view.phase)}` : "Study tools"}</span>
      {lowData && <span className={styles.lowTag} aria-hidden="true">Low data</span>}
    </button>
    {open && <div id={panel} className={styles.dockPanel} role="group" aria-label="Study tools" onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); } }}>
      {showTimer && <section aria-labelledby={`${panel}-timer`}>
        <h2 id={`${panel}-timer`}>Focus timer</h2>
        <div className={styles.clock} data-phase={view.phase ?? "idle"}>
          <span className={styles.phase}>{running ? `${phaseLabel(view.phase)}${view.status === "paused" ? " (paused)" : ""}` : "Ready"}</span>
          <span className={styles.time} role="timer" aria-label={`${formatClock(view.remainingMs)} left`}>{formatClock(view.remainingMs)}</span>
        </div>
        <div className={styles.bar2} role="progressbar" aria-label="Time used in this session" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(view.progress * 100)}><span style={{ width: `${view.progress * 100}%` }} /></div>
        <div className={styles.row}>
          {view.status === "idle" && <button type="button" className="button primary" onClick={focus.start}>Start {record.settings.focusMinutes}-minute focus</button>}
          {view.status === "running" && <button type="button" className="button" onClick={focus.pause}>Pause</button>}
          {view.status === "paused" && <button type="button" className="button primary" onClick={focus.resume}>Resume</button>}
          {running && <button type="button" className="button" onClick={focus.stop}>{view.phase === "focus" ? "End now and count it" : "Skip the break"}</button>}
        </div>
        <p className={styles.totals}>{describeToday(focus.summary)}<br />{describeWeek(focus.summary)}</p>
        <details className={styles.settings}>
          <summary>Timer settings</summary>
          <label>Focus length: <output>{record.settings.focusMinutes} minutes</output>
            <input type="range" min={MIN_FOCUS} max={MAX_FOCUS} step={5} value={record.settings.focusMinutes} onChange={(event) => focus.settings({ focusMinutes: Number(event.target.value) })} />
          </label>
          <label>Break: <output>{record.settings.breakMinutes} minutes</output>
            <input type="range" min={1} max={30} step={1} value={record.settings.breakMinutes} onChange={(event) => focus.settings({ breakMinutes: Number(event.target.value) })} />
          </label>
          <label>Long break (after {record.settings.sessionsBeforeLong} sessions): <output>{record.settings.longBreakMinutes} minutes</output>
            <input type="range" min={5} max={60} step={5} value={record.settings.longBreakMinutes} onChange={(event) => focus.settings({ longBreakMinutes: Number(event.target.value) })} />
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={record.settings.chime} onChange={(event) => { focus.settings({ chime: event.target.checked }); if (event.target.checked && unlockAudio()) playChime(); }} />
            Play a quiet chime when a session ends
          </label>
          {running && <small>A new length applies from the next session. This one is {Math.round(plannedMsFor(record.settings, view.phase ?? "focus") / 60_000)} minutes.</small>}
        </details>
      </section>}

      {showLow && <section aria-labelledby={`${panel}-low`} className={styles.lowData}>
        <h2 id={`${panel}-low`}>Low-data mode</h2>
        <label className={styles.check}>
          <input type="checkbox" checked={lowData} onChange={(event) => setLowData(event.target.checked)} />
          Use low-data mode
        </label>
        <details open={lowData}>
          <summary>What it changes</summary>
          <ul>{lowDataChanges.map((line) => <li key={line}>{line}</li>)}</ul>
          <small>{lowDataLimit}</small>
        </details>
      </section>}
      <p className={styles.privacy}>Saved in this browser only. Nothing here is sent anywhere.</p>
    </div>}
  </div>;
}
