"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { checkNumeric, displayAnswer } from "@/lib/content/check";
import type { SkillSubject } from "@/lib/study/commandWords";
import type { StudyContext } from "@/lib/study/context";
import {
  differentSeed, emptyGraphRecord, generateSet, graphSkills, isAdvancedLevel, normaliseGraphRecord, rangeText, recordGraphAnswer, skillLabels,
  type ChoiceAnswer, type GraphRecord, type GraphSkill, type GraphTask, type NumericAnswer,
} from "@/lib/study/graphSkills";
import { newSeed } from "@/lib/study/skillsRandom";
import { useStudyStore } from "@/lib/study/store";
import { GraphFigure } from "./GraphFigure";
import styles from "./skills.module.css";

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
const subjectName: Record<SkillSubject, string> = { chemistry: "Chemistry", physics: "Physics" };
const setSize = 6;

/**
 * Graph skills: read a value, find a gradient or an area, name a shape, pick a line of best fit, spot the anomaly, give the unit.
 * Every graph is drawn from a seeded generator, so "Try this set again" gives the same graphs and "New set" gives new ones; the
 * set you are on is kept, so a reload shows the same graphs. This is a subject-pass tool: SkillsView wraps it in the graphSkills gate.
 */
export function GraphSkillsTab({ ctx }: { ctx: Pick<StudyContext, "syllabus" | "userId" | "course"> }) {
  const [stored, setStored] = useStudyStore<GraphRecord>(ctx.userId, "graph-skills", emptyGraphRecord);
  const record = useMemo(() => normaliseGraphRecord(stored), [stored]);
  const [subject, setSubject] = useState<SkillSubject>(ctx.syllabus.subject === "physics" ? "physics" : "chemistry");
  const [skill, setSkill] = useState<GraphSkill | "all">("all");
  const [round, setRound] = useState(0);
  const advanced = isAdvancedLevel(ctx.course.level);
  const tasks = useMemo(() => generateSet({ seed: record.seed, subject, skill: skill === "all" ? undefined : skill, advanced, count: setSize }), [record.seed, subject, skill, advanced]);
  const skillSelect = useId();

  const newSet = () => { setStored((previous) => { const current = normaliseGraphRecord(previous); return { ...current, seed: differentSeed(current.seed, newSeed()) }; }); setRound(0); };
  const marked = (taskSkill: GraphSkill, ok: boolean) => setStored((previous) => recordGraphAnswer(normaliseGraphRecord(previous), taskSkill, ok));

  return <div className={styles.panel}>
    <section className={styles.card} aria-labelledby="gs-intro">
      <h3 id="gs-intro">Practise reading graphs</h3>
      <p>Each set has {setSize} graphs. Read the values, work out the gradient or the area, and give the unit. Marked by computer against the data the graph was drawn from, with the working shown afterwards.{advanced ? " Your course level includes the A level graphs, such as the pKa from a titration curve." : ""}</p>
      <div className={styles.setBar}>
        <div className={styles.segmented} role="group" aria-label="Subject">
          {(["chemistry", "physics"] as const).map((item) => <button key={item} type="button" aria-pressed={subject === item} onClick={() => { setSubject(item); setRound(0); }}>{subjectName[item]}</button>)}
        </div>
        <label className={styles.field} htmlFor={skillSelect}>Skill
          <select id={skillSelect} value={skill} onChange={(event) => { setSkill(event.target.value as GraphSkill | "all"); setRound(0); }}>
            <option value="all">All skills, mixed</option>
            {graphSkills.map((item) => <option key={item} value={item}>{skillLabels[item]}</option>)}
          </select>
        </label>
        <button type="button" className="button" onClick={() => setRound((value) => value + 1)}>Try this set again</button>
        <button type="button" className="button primary" onClick={newSet}>New set</button>
      </div>
    </section>

    <Run key={`${record.seed}-${subject}-${skill}-${round}`} tasks={tasks} onMarked={marked} onRetry={() => setRound((value) => value + 1)} onNewSet={newSet} />

    <section className={styles.card} aria-labelledby="gs-tally">
      <h3 id="gs-tally">Your answers so far</h3>
      <ul className={styles.tally}>
        {graphSkills.map((item) => { const tally = record.skills[item]; return <li key={item}><b>{skillLabels[item]}</b>{tally ? `${tally.right} of ${tally.tried} right` : "Not tried yet"}</li>; })}
      </ul>
      <p className={styles.muted}>Counted from the answers you have marked in this browser{ctx.userId ? " for your account" : ""}. A right number with the wrong unit is counted as not right.</p>
    </section>
  </div>;
}

function Run({ tasks, onMarked, onRetry, onNewSet }: { tasks: GraphTask[]; onMarked: (skill: GraphSkill, ok: boolean) => void; onRetry: () => void; onNewSet: () => void }) {
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<(boolean | null)[]>(() => tasks.map(() => null));
  const [summary, setSummary] = useState(false);
  const [moved, setMoved] = useState(false);
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const answered = outcomes.filter((item) => item !== null).length;
  // After "Next graph", put focus on that graph's button in the stepper, so a keyboard or screen reader user lands where the change is.
  useEffect(() => { if (moved) stepRefs.current[index]?.focus(); }, [moved, index]);

  if (tasks.length === 0) return <section className={styles.card}><p>There are no graphs for this choice yet.</p></section>;

  const mark = (i: number, ok: boolean) => { setOutcomes((previous) => previous.map((value, j) => j === i ? ok : value)); onMarked(tasks[i].skill, ok); };
  const next = () => {
    setMoved(true);
    const after = outcomes.findIndex((item, i) => item === null && i > index);
    if (after >= 0) setIndex(after);
    else if (index + 1 < tasks.length) setIndex(index + 1);
    else setSummary(true);
  };

  if (summary) {
    const right = outcomes.filter(Boolean).length;
    return <section className={styles.card} aria-labelledby="gs-done">
      <h3 id="gs-done">Set finished</h3>
      <p className={styles.scoreline}>{right} of {tasks.length} right</p>
      <ul className={styles.summaryList}>
        {tasks.map((task, i) => <li key={task.id}><span aria-hidden="true">{outcomes[i] ? "✓" : outcomes[i] === false ? "✗" : "–"}</span><span className={outcomes[i] ? styles.verdictRight : outcomes[i] === false ? styles.verdictWrong : undefined}>{outcomes[i] ? "Right" : outcomes[i] === false ? "Not yet" : "Skipped"}</span><span>{skillLabels[task.skill]}: {task.title}</span></li>)}
      </ul>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={onRetry}>Try this set again</button>
        <button type="button" className="button primary" onClick={onNewSet}>New set</button>
        <button type="button" className={styles.linkButton} onClick={() => setSummary(false)}>Look at the graphs again</button>
      </div>
    </section>;
  }

  return <section className={styles.card} aria-label="Graph set">
    <ol className={styles.stepper} aria-label="Graphs in this set">
      {tasks.map((task, i) => <li key={task.id}>
        <button type="button" ref={(element) => { stepRefs.current[i] = element; }} className={styles.step} aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}
          aria-label={`Graph ${i + 1} of ${tasks.length}, ${outcomes[i] === null ? "not answered" : outcomes[i] ? "right" : "not right"}`}>
          {i + 1}{outcomes[i] !== null && <span className={outcomes[i] ? styles.stepRight : styles.stepWrong} aria-hidden="true">{outcomes[i] ? "✓" : "✗"}</span>}
        </button>
      </li>)}
    </ol>
    {tasks.map((task, i) => <div key={task.id} hidden={i !== index}>
      <TaskCard task={task} number={i + 1} total={tasks.length} onMarked={(ok) => mark(i, ok)} />
      {outcomes[i] !== null && i === index && <div className={styles.actions} style={{ marginTop: 14 }}>
        <button type="button" className="button primary" onClick={next}>{answered === tasks.length ? "See how you did" : index + 1 === tasks.length ? "Go to the next unanswered graph" : "Next graph"}</button>
      </div>}
    </div>)}
  </section>;
}

function TaskCard({ task, number, total, onMarked }: { task: GraphTask; number: number; total: number; onMarked: (ok: boolean) => void }) {
  return <article className={styles.exercise} aria-label={`Graph ${number} of ${total}: ${task.title}`}>
    <div className={styles.taskHead}>
      <h3>{task.title}</h3>
      <span className={styles.row}>
        <span className={cx(styles.chipLabel, styles.chipStrong)}>{skillLabels[task.skill]}</span>
        {task.advanced && <span className={styles.chipLabel}>A level</span>}
      </span>
    </div>
    <p className={styles.muted}>{task.context}</p>
    <div className={styles.layout}>
      <div className={styles.figureBox}><GraphFigure figure={task.figure} title={task.title} /></div>
      <div className={styles.askBox}>
        <p className={styles.prompt}>{task.prompt}</p>
        {task.answer.type === "numeric" ? <NumericAsk answer={task.answer} onMarked={onMarked} /> : <ChoiceAsk answer={task.answer} onMarked={onMarked} />}
      </div>
    </div>
  </article>;
}

function NumericAsk({ answer, onMarked }: { answer: NumericAnswer; onMarked: (ok: boolean) => void }) {
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [result, setResult] = useState<ReturnType<typeof checkNumeric> | null>(null);
  const idValue = useId(), idUnit = useId();
  const q = answer.question, needsUnit = answer.menu.length > 0;
  const unitText = q.unit ? ` ${q.unit}` : "";
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (result || !value.trim() || (needsUnit && !unit)) return;
    const outcome = checkNumeric(q, value, unit);
    setResult(outcome);
    onMarked(outcome.correct);
  };
  return <>
    <form className={styles.answerRow} onSubmit={submit}>
      <label className={styles.srOnly} htmlFor={idValue}>Your answer, a number</label>
      <input id={idValue} inputMode="decimal" autoComplete="off" spellCheck={false} placeholder="Type your number" value={value} disabled={Boolean(result)} onChange={(event) => setValue(event.target.value)} />
      {needsUnit && <>
        <label className={styles.srOnly} htmlFor={idUnit}>Unit</label>
        <select id={idUnit} value={unit} disabled={Boolean(result)} onChange={(event) => setUnit(event.target.value)}>
          <option value="">Choose the unit</option>
          {answer.menu.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </>}
      {!result && <button type="submit" className="button primary" disabled={!value.trim() || (needsUnit && !unit)}>Check answer</button>}
    </form>
    {!result && <p className={styles.muted}>Read the grid carefully: a small range of answers is accepted, because no one can read a graph exactly.</p>}
    <div role="status" aria-live="polite">
      {result && <div className={cx(styles.result, result.correct ? styles.right : styles.wrong)}>
        <b>{result.correct ? "Correct." : result.valueOk ? "Right number, wrong unit." : "Not quite."}</b>
        {result.notes.map((note) => <p key={note}>{note}</p>)}
        <p><b>The answer is about {displayAnswer(q)}{unitText}.</b> Anything from {rangeText(answer)}{unitText} is accepted.</p>
        <p><b>Working</b></p>
        <ol className={styles.working}>{q.working.map((line) => <li key={line}>{line}</li>)}</ol>
        <p>{q.why}</p>
      </div>}
    </div>
  </>;
}

function ChoiceAsk({ answer, onMarked }: { answer: ChoiceAnswer; onMarked: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = chosen === answer.answer;
  const check = () => { if (chosen === null) return; setChecked(true); onMarked(chosen === answer.answer); };
  return <>
    <div className={styles.options} role="group" aria-label="Answer options">
      {answer.options.map((text, index) => {
        const isKey = index === answer.answer, isMine = chosen === index;
        return <button key={text} type="button" aria-pressed={isMine} disabled={checked}
          className={cx(styles.option, checked && isKey && styles.correct, checked && isMine && !isKey && styles.incorrect)} onClick={() => setChosen(index)}>
          <span className={styles.letter} aria-hidden="true">{"ABCDEFGH"[index]}</span>
          <span>
            {text}
            {checked && isKey && <span className={cx(styles.verdict, styles.verdictRight)}>✓ The right answer</span>}
            {checked && isMine && !isKey && <span className={cx(styles.verdict, styles.verdictWrong)}>✗ Your answer</span>}
          </span>
        </button>;
      })}
    </div>
    {!checked && <div className={styles.actions}><button type="button" className="button primary" disabled={chosen === null} onClick={check}>Check answer</button></div>}
    <div role="status" aria-live="polite">
      {checked && <div className={cx(styles.result, right ? styles.right : styles.wrong)}>
        <b>{right ? "Correct." : `Not quite. The answer is ${answer.options[answer.answer]}.`}</b>
        <p>{answer.why}</p>
      </div>}
    </div>
  </>;
}
