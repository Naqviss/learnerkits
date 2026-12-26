"use client";

import { useMemo, useState } from "react";
import { unitsOf, type Leaf } from "@/lib/content/syllabus";
import type { Syllabus } from "@/lib/content/types";
import { clampMinutes, duration, guideMinutes, newSeed, paperKinds, paperSizes, type PaperKind, type PaperSetup, type PastSitting, type Timing } from "@/lib/study/paperPractice";
import base from "../../examPrep.module.css";
import { TierToggle } from "../TierToggle";
import { useTier } from "../tier";
import styles from "./papers.module.css";

const when = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const kindLabel = (kind: PaperKind) => paperKinds.find((item) => item.id === kind)?.label ?? kind;

/** Choosing a paper: style, units, size and timing, then the previous papers. Nothing is loaded until the student starts. */
export function PaperSetupPanel({ syllabus, reachable, history, busy, onStart }: {
  syllabus: Syllabus;
  /** Which subtopics the student can open; units with none are not offered. */
  reachable: (leaf: Leaf) => boolean;
  history: readonly PastSitting[];
  busy: boolean;
  onStart: (setup: PaperSetup) => void;
}) {
  const units = useMemo(() => unitsOf(syllabus).filter((unit) => unit.leaves.some((leaf) => reachable(leaf) && leaf.concepts.length > 0)), [syllabus, reachable]);
  const [tier] = useTier();
  const tiered = Boolean(syllabus.tiers);
  const [kind, setKind] = useState<PaperKind>("mixed");
  const [scope, setScope] = useState<"all" | "some">("all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [marks, setMarks] = useState<number>(20);
  const [timing, setTiming] = useState<Timing["mode"]>("guide");
  const [minutes, setMinutes] = useState("");
  const [tried, setTried] = useState(false);

  const customMinutes = minutes.trim() === "" ? marks : clampMinutes(Number(minutes));
  const needUnits = scope === "some" && chosen.length === 0;
  const start = () => {
    setTried(true);
    if (needUnits) return;
    const picked = scope === "some" && chosen.length < units.length ? units.filter((unit) => chosen.includes(unit.slug)).map((unit) => unit.slug) : [];
    onStart({
      kind, units: picked, marks, seed: newSeed(),
      timing: timing === "custom" ? { mode: "custom", minutes: customMinutes } : { mode: timing },
      supplement: !tiered || tier === "supplement",
    });
  };
  const toggle = (slug: string) => setChosen((list) => (list.includes(slug) ? list.filter((item) => item !== slug) : [...list, slug]));

  return <>
    <section className={base.panel} aria-labelledby="paper-setup">
      <div className={styles.stack}>
        <div className={base.panelTop}><h3 id="paper-setup">Build a paper</h3></div>
        <p className={styles.lead}>Choose what the paper is like. The questions are drawn from the lessons you can open, spread evenly across the units you pick, with none repeated. Every answer you give also counts in your practice record.</p>

        <fieldset className={styles.group}>
          <legend>Paper style</legend>
          <div className={styles.choices}>
            {paperKinds.map((item) => <label key={item.id} className={styles.choice}>
              <input type="radio" name="paper-kind" checked={kind === item.id} onChange={() => setKind(item.id)} />
              <span><b>{item.label}</b><small>{item.detail}</small></span>
            </label>)}
          </div>
          {kind === "practical" && <p className={styles.hint} style={{ marginTop: 10 }}>There are fewer practical-skills questions than other kinds, so a practical paper can come out shorter than the size you choose. We tell you when it does.</p>}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>What it covers</legend>
          <div className={styles.choices}>
            <label className={styles.choice}><input type="radio" name="paper-scope" checked={scope === "all"} onChange={() => setScope("all")} /><span><b>The whole syllabus</b><small>{units.length} {units.length === 1 ? "unit" : "units"}</small></span></label>
            <label className={styles.choice}><input type="radio" name="paper-scope" checked={scope === "some"} onChange={() => setScope("some")} /><span><b>Units I choose</b><small>Tick the units to draw from.</small></span></label>
          </div>
          {scope === "some" && <>
            <div className={styles.units} role="group" aria-label="Units to draw from">
              {units.map((unit) => <label key={unit.slug} className={styles.choice}>
                <input type="checkbox" checked={chosen.includes(unit.slug)} onChange={() => toggle(unit.slug)} />
                <span>{unit.ref ? `${unit.ref}. ` : ""}{unit.title}</span>
              </label>)}
            </div>
            <div className={styles.unitTools}>
              <button type="button" className={styles.linkButton} onClick={() => setChosen(units.map((unit) => unit.slug))}>Tick all</button>
              <button type="button" className={styles.linkButton} onClick={() => setChosen([])}>Clear</button>
              <span aria-live="polite">{chosen.length} of {units.length} ticked</span>
            </div>
          </>}
          {tiered && <div style={{ marginTop: 12 }}><TierToggle /><p className={styles.hint} style={{ marginTop: 8 }}>Core only leaves out the questions marked Supplement.</p></div>}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Size</legend>
          <p className={styles.hint}>About this many marks. These sizes are LearnerKits’ own, and a paper can hold a mark or two fewer when the questions cannot add up exactly.</p>
          <div className={`${styles.choices} ${styles.three}`}>
            {paperSizes.map((size) => <label key={size} className={styles.choice}>
              <input type="radio" name="paper-size" checked={marks === size} onChange={() => setMarks(size)} />
              <span><b>{size} marks</b><small>{size === 20 ? "A short set" : size === 40 ? "A medium paper" : "A long paper"}</small></span>
            </label>)}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Timing</legend>
          <p className={styles.hint}>The clock runs from the moment the paper starts and carries on if you reload the page.</p>
          <div className={`${styles.choices} ${styles.three}`}>
            <label className={styles.choice}><input type="radio" name="paper-timing" checked={timing === "guide"} onChange={() => setTiming("guide")} /><span><b>Guide time</b><small>About one minute a mark: {guideMinutes(marks)} minutes</small></span></label>
            <label className={styles.choice}><input type="radio" name="paper-timing" checked={timing === "custom"} onChange={() => setTiming("custom")} /><span><b>My own time</b><small>Set the minutes yourself.</small></span></label>
            <label className={styles.choice}><input type="radio" name="paper-timing" checked={timing === "untimed"} onChange={() => setTiming("untimed")} /><span><b>Untimed</b><small>No clock. Your time is still recorded.</small></span></label>
          </div>
          {timing === "custom" && <label className={styles.minutes}>Minutes <input type="number" inputMode="numeric" min={1} max={300} placeholder={String(marks)} value={minutes} onChange={(event) => setMinutes(event.target.value)} /> <span className={styles.fine}>(1 to 300)</span></label>}
        </fieldset>

        <div className={styles.startRow}>
          <button type="button" className="button primary" disabled={busy} onClick={start}>{busy ? "Choosing your questions…" : "Build my paper"}</button>
          <p>{kindLabel(kind)} · {scope === "all" ? "whole syllabus" : `${chosen.length} ${chosen.length === 1 ? "unit" : "units"}`} · about {marks} marks · {timing === "untimed" ? "untimed" : `${timing === "guide" ? guideMinutes(marks) : customMinutes} minutes`}</p>
        </div>
        {tried && needUnits && <p className={styles.formError} role="alert">Tick at least one unit, or choose the whole syllabus.</p>}
      </div>
    </section>

    <section className={base.panel} aria-labelledby="paper-history">
      <div className={base.panelTop}><h3 id="paper-history">Your previous papers</h3>{history.length > 0 && <span className={base.badge}>{history.length} saved</span>}</div>
      {history.length === 0
        ? <p>No papers yet. Finish one and it will be listed here with its marks, so you can see whether you are improving.</p>
        : <ul className={styles.history}>{history.map((entry) => <li key={entry.id}>
          <div>
            <b>{entry.scope}</b>
            <small>{when(entry.at)} · {kindLabel(entry.setup.kind)} · {entry.questions} questions · {entry.minutes === null ? `untimed, took ${duration(entry.seconds)}` : `${duration(entry.seconds)} of ${entry.minutes} min`}</small>
          </div>
          <div className={styles.mark}>{entry.earned} / {entry.available}<small>{entry.percent}%</small></div>
          <button type="button" className={`button ${styles.again}`} disabled={busy} onClick={() => onStart(entry.setup)}>Sit this paper again</button>
        </li>)}</ul>}
    </section>
  </>;
}
