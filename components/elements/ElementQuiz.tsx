"use client";

import { useState } from "react";
import { ROUND_LENGTH, makeQuestion, quizModes, type Question, type QuizMode } from "@/lib/simulations/chemistry/quiz";
import styles from "./quiz.module.css";

const ROUND = ROUND_LENGTH;

/** A 60-question multiple-choice round on the elements (no element repeats). Nothing is stored. */
export function ElementQuiz() {
  const [mode, setMode] = useState<QuizMode>("symbol-name");
  const [q, setQ] = useState<Question | null>(null);
  const [n, setN] = useState(0), [score, setScore] = useState(0), [picked, setPicked] = useState<string | null>(null);
  const [used, setUsed] = useState<string[]>([]), [ended, setEnded] = useState(false);
  const ask = (m: QuizMode, seen: string[]) => { const next = makeQuestion(m, Math.random, new Set(seen)); setUsed([...seen, next.symbol]); setQ(next); };
  const start = (m: QuizMode = mode) => { setMode(m); setN(0); setScore(0); setPicked(null); setEnded(false); ask(m, []); };
  const answer = (option: string) => { if (picked || !q) return; setPicked(option); if (option === q.answer) setScore((s) => s + 1); };
  const next = () => { setPicked(null); setN((i) => i + 1); if (n + 1 < ROUND) ask(mode, used); };
  const finished = q !== null && (n >= ROUND || ended);
  const answered = n + (picked !== null ? 1 : 0);

  return <section className={styles.quiz} aria-label="Element quiz">
    <header><h2>Element quiz</h2>{q && !finished && <span>{n + 1} / {ROUND} · {score} correct</span>}</header>
    <div className={styles.modes} role="group" aria-label="Quiz type">
      {quizModes.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => start(m.id)}>{m.label}</button>)}
    </div>
    {!q && <button type="button" className={styles.start} onClick={() => start()}>Start a 60-question round</button>}
    {q && !finished && <>
      <p className={styles.prompt}>{q.prompt}</p>
      <div className={styles.options}>
        {q.options.map((o) => <button key={o} type="button" disabled={picked !== null && o !== picked && o !== q.answer}
          data-state={picked === null ? undefined : o === q.answer ? "right" : o === picked ? "wrong" : undefined} onClick={() => answer(o)}>{o}</button>)}
      </div>
      <p className={styles.feedback} role="status">{picked === null ? "" : picked === q.answer ? "Correct!" : `Not quite. The answer is ${q.answer}.`}</p>
      {picked !== null && <button type="button" className={styles.start} onClick={next}>{n + 1 >= ROUND ? "See my score" : "Next question"}</button>}
      <button type="button" className={styles.endRound} onClick={() => setEnded(true)}>End round</button>
    </>}
    {finished && <div className={styles.result} role="status">
      <strong>You got {score} out of {ended ? answered : ROUND}</strong>
      <button type="button" className={styles.start} onClick={() => start()}>Play again</button>
    </div>}
  </section>;
}
