"use client";

import { useState, type FormEvent } from "react";
import type { LibrarySimulation } from "@/lib/app/library";
import { saveKitFile } from "@/lib/save-kit-file";
import {
  MISSION_IDS, addMeasurement, completedMissions, measurementsCsv, missionDefinitions, missionState, removeMeasurement, setMission,
  useMeasurements, useMissionProgress, type MissionId,
} from "@/lib/app/notebook";
import { SyncNote } from "./AccountCard";
import styles from "./notebook.module.css";

/** Worked hints for the investigation labs: what to do, how to measure, what to watch out for. */
export type LabGuide = { mission: string; challenge: string; explanation: string; measurement: string; method: string; caution: string };

type Tab = "missions" | "measurements";

export function LabNotebook({ sim, guide }: { sim: LibrarySimulation; guide?: LabGuide }) {
  const [tab, setTab] = useState<Tab>("missions");
  const progress = useMissionProgress(sim.slug);
  const records = useMeasurements(sim.slug);
  const done = completedMissions(progress);
  const [exportMessage, setExportMessage] = useState("");
  async function exportNotebook() {
    const lines = [sim.title, "", "Missions"];
    const prompts = guide ? [guide.challenge, guide.method, guide.explanation] : [];
    missionDefinitions(sim.title, sim.outcome, sim.concepts).forEach((mission, index) => {
      const state = missionState(progress, mission.id);
      lines.push("", mission.title, prompts[index] ?? mission.prompt, state.completed ? "Complete" : "In progress", state.evidence);
    });
    lines.push("", "Trials");
    if (!records.length) lines.push("No saved trials.");
    [...records].reverse().forEach((trial, index) => {
      lines.push("", `Trial ${index + 1}: ${trial.title}`, trial.at, `Conditions: ${trial.conditions}`, `Observation: ${trial.observation}`);
    });
    try {
      await saveKitFile(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }), `${sim.slug}-notebook.txt`);
      setExportMessage("Notebook exported.");
    } catch { setExportMessage("Export did not finish."); }
  }
  return <section className={styles.notebook} aria-label={`${sim.title} missions and measurements`}>
    <div className={styles.tabs} role="tablist" aria-label="Notebook">
      <button type="button" role="tab" id="tab-missions" aria-selected={tab === "missions"} aria-controls="panel-missions" onClick={() => setTab("missions")}>Missions <b>{done}/{MISSION_IDS.length}</b></button>
      <button type="button" role="tab" id="tab-measurements" aria-selected={tab === "measurements"} aria-controls="panel-measurements" onClick={() => setTab("measurements")}>Measurements <b>{records.length}</b></button>
    </div>
    {tab === "missions"
      ? <div role="tabpanel" id="panel-missions" aria-labelledby="tab-missions"><Missions sim={sim} guide={guide} /></div>
      : <div role="tabpanel" id="panel-measurements" aria-labelledby="tab-measurements"><Measurements sim={sim} guide={guide} /></div>}
    <button className={styles.secondary} onClick={exportNotebook}>Export notebook (.txt)</button>
    <span role="status">{exportMessage}</span>
  </section>;
}

function Missions({ sim, guide }: { sim: LibrarySimulation; guide?: LabGuide }) {
  const progress = useMissionProgress(sim.slug);
  const definitions = missionDefinitions(sim.title, sim.outcome, sim.concepts);
  // Investigation labs come with their own wording for each step.
  const prompts = guide ? [guide.challenge, guide.method, guide.explanation] : [];
  const done = completedMissions(progress);
  return <div className={styles.missions}>
    <div className={styles.summary}>
      <div><small>Mission progress</small><strong>{done} of {definitions.length} complete</strong></div>
      <progress max={definitions.length} value={done} aria-label="Missions completed" />
    </div>
    {guide && <p className={styles.goal}><small>Goal</small>{guide.mission}</p>}
    {definitions.map((mission, index) => {
      const state = missionState(progress, mission.id);
      const update = (patch: Partial<typeof state>) => setMission(sim.slug, mission.id as MissionId, { ...state, ...patch });
      return <article key={mission.id} className={styles.mission} data-complete={state.completed}>
        <header><span>{mission.number}</span><div><small>{state.completed ? "Complete" : "In progress"}</small><h3>{mission.title}</h3></div></header>
        <p>{prompts[index] ?? mission.prompt}</p>
        <label>{mission.evidenceLabel}
          <textarea maxLength={2000} rows={4} value={state.evidence} onChange={(event) => update({ evidence: event.target.value })} />
        </label>
        <label className={styles.check}><input type="checkbox" checked={state.completed} onChange={(event) => update({ completed: event.target.checked })} />Mark as complete</label>
      </article>;
    })}
    <p className={styles.saved}><SyncNote /></p>
  </div>;
}

function Measurements({ sim, guide }: { sim: LibrarySimulation; guide?: LabGuide }) {
  const records = useMeasurements(sim.slug);
  const [title, setTitle] = useState(""), [conditions, setConditions] = useState(""), [observation, setObservation] = useState("");
  const [message, setMessage] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;
    addMeasurement(sim.slug, { title: title.trim(), conditions: conditions.trim(), observation: observation.trim() });
    setTitle(""); setConditions(""); setObservation(""); setMessage("Trial saved.");
  };
  const exportCsv = async () => {
    try { await saveKitFile(new Blob([measurementsCsv(records)], { type: "text/csv" }), `${sim.slug}-measurements.csv`); setMessage("Notebook exported."); }
    catch { setMessage("Export did not finish."); }
  };
  return <div className={styles.measure}>
    {guide && <aside className={styles.method}><small>How to measure</small><strong>{guide.measurement}</strong><p>{guide.method}</p><p className={styles.caution}><b>Careful:</b> {guide.caution}</p></aside>}
    <form onSubmit={submit}>
      <div className={styles.formHead}><div><small>New trial</small><h3>Record an experiment</h3></div><span>{records.length} saved</span></div>
      <label>Trial name<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Higher temperature trial" /></label>
      <label>Conditions and control values<textarea maxLength={1000} rows={3} value={conditions} onChange={(event) => setConditions(event.target.value)} placeholder="Record the variables you used." /></label>
      <label>Measurement or observation<textarea maxLength={2000} rows={4} value={observation} onChange={(event) => setObservation(event.target.value)} placeholder="What did you measure or notice?" /></label>
      <button className={styles.primary} type="submit">Save trial</button>
    </form>
    <div className={styles.history}>
      <div className={styles.formHead}><div><small>Your notebook</small><h3>Saved trials</h3></div>
        {records.length > 0 && <button type="button" className={styles.secondary} onClick={() => void exportCsv()}>Export CSV</button>}
      </div>
      {records.length === 0 ? <p className={styles.empty}>No trials saved yet. Run the simulation, then record your first result.</p>
        : <ul>{records.map((record, index) => <li key={record.id}>
          <header><span>Trial {records.length - index}</span><time dateTime={record.at}>{new Date(record.at).toLocaleDateString()}</time></header>
          <h4>{record.title}</h4>
          {record.conditions && <p><b>Conditions</b>{record.conditions}</p>}
          {record.observation && <p><b>Observation</b>{record.observation}</p>}
          <button type="button" onClick={() => { if (window.confirm(`Delete “${record.title}” from your notebook?`)) removeMeasurement(sim.slug, record.id); }}>Delete</button>
        </li>)}</ul>}
    </div>
    <p className={styles.saved} role="status">{message || <SyncNote />}</p>
  </div>;
}
