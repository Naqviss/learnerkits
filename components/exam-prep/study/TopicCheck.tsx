"use client";

import { useState } from "react";
import { shuffle } from "@/lib/content/check";
import { recordAnswer, recordCheck, type CheckScore } from "@/lib/content/progress";
import base from "../examPrep.module.css";
import styles from "./study.module.css";
import { QuestionCard, type Outcome } from "./QuestionCard";
import type { Item } from "./Practice";

const checkLength = 10;

/** Easy questions first, then harder ones, mixing the three question types. */
export function pickCheck(items: Item[], random: () => number = Math.random): Item[] {
  const picked = shuffle(items, random).slice(0, checkLength);
  return picked.sort((a, b) => a.question.difficulty - b.question.difficulty);
}

type Result = { item: Item; outcome: Outcome };

export function TopicCheck({ items, checkKey, userId, previous }: { items: Item[]; checkKey: string; userId: string | null; previous: CheckScore | undefined }) {
  const [run, setRun] = useState<{ id: number; set: Item[] } | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [saved, setSaved] = useState<CheckScore | null>(null);
  const [step, setStep] = useState(0);
  const start = () => { setRun({ id: (run?.id ?? 0) + 1, set: pickCheck(items) }); setResults([]); setSaved(null); setStep(0); };

  if (!run) return <section className={base.panel}>
    <div className={base.panelTop}><h3>Topic check</h3>{previous && <span className={`${base.badge} ${base.free}`}>Best {previous.best}%</span>}</div>
    <p>{Math.min(items.length, checkLength)} mixed questions from this subtopic, easiest first. You get no hints. At the end you see your score and which ideas to revise.</p>
    <button type="button" className="button primary" disabled={!items.length} onClick={start}>{previous ? "Take the check again" : "Start the check"}</button>
  </section>;

  const total = run.set.length, current = run.set[step];
  const finished = step >= total;
  const earned = results.reduce((sum, result) => sum + result.outcome.score, 0), available = results.reduce((sum, result) => sum + result.outcome.max, 0);
  const percent = available ? Math.round((earned / available) * 100) : 0;
  const answer = (item: Item, outcome: Outcome) => {
    recordAnswer(userId, item.concept.id, item.question.id, outcome.fullyCorrect);
    const next = [...results, { item, outcome }];
    setResults(next);
    if (next.length === total) {
      const marks = next.reduce((sum, result) => sum + result.outcome.score, 0), max = next.reduce((sum, result) => sum + result.outcome.max, 0);
      setSaved(recordCheck(userId, checkKey, max ? Math.round((marks / max) * 100) : 0));
    }
  };

  if (finished) {
    const missed = [...new Map(results.filter((result) => !result.outcome.fullyCorrect).map((result) => [result.item.concept.id, result.item.concept.title])).values()];
    return <section className={base.panel} aria-live="polite">
      <div className={base.panelTop}><h3>Check complete</h3>{saved && <span className={`${base.badge} ${base.free}`}>Best {saved.best}%</span>}</div>
      <p className={styles.bigScore}>{earned} / {available} <small>{percent}%</small></p>
      <p>{percent >= 80 ? "Strong. You are ready to move on." : percent >= 60 ? "Good. A little more practice on the questions you missed will secure this." : percent >= 40 ? "Getting there. Re-read the lesson, then work through the practice questions." : "This topic needs more work. Start with the lesson, then use the practice questions one at a time."}</p>
      {missed.length > 0 && <p><b>Revise:</b> {missed.join(", ")}.</p>}
      <ol className={styles.review}>{results.map((result, index) => <li key={result.item.question.id} data-state={result.outcome.fullyCorrect ? "right" : result.outcome.score > 0 ? "partial" : "wrong"}>
        <span>{index + 1}</span><span>{result.item.concept.title}</span><b>{result.outcome.score} / {result.outcome.max}</b>
      </li>)}</ol>
      <button type="button" className="button primary" onClick={start}>Take another check</button>
    </section>;
  }

  const answered = results.length > step;
  return <section aria-label="Topic check">
    <div className={base.meterBox}>
      <div className={base.meterTop}><strong>Question {step + 1} of {total}</strong><span>{earned} / {available} marks so far</span></div>
      <div className={base.meter}><span data-level="mid" style={{ width: `${(results.length / total) * 100}%` }} /></div>
    </div>
    <QuestionCard key={`${run.id}-${current.question.id}`} question={current.question} number={step + 1} hints={false} retry={false} onDone={(outcome) => answer(current, outcome)} />
    {answered && <div className={styles.nextRow}><button type="button" className="button primary" onClick={() => setStep(step + 1)}>{step + 1 === total ? "See my score" : "Next question →"}</button></div>}
  </section>;
}
