"use client";

import { useEffect, useRef, useState } from "react";
import { buildExam, topics, type ExamQuestion, type Topic } from "@/lib/simulations/chemistry/practice";
import { shuffle } from "@/lib/simulations/chemistry/quiz";
import { clearMistakes, localDay, saveExam, useExamLog } from "@/lib/app/progress";
import styles from "./practice.module.css";

const SECONDS_PER_QUESTION = 30;
type Run = { questions: ExamQuestion[]; index: number; picked: string | null; right: string[]; wrong: ExamQuestion[]; started: number; timed: boolean; review: boolean; topics: Topic[] };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/** Practice tests: mixed topics, optional timer, a mistakes list to review, and a score history. */
export function ExamPractice() {
  const log = useExamLog();
  const [chosen, setChosen] = useState<Topic[]>(["shapes", "polarity", "ions", "mass"]);
  const [length, setLength] = useState(20);
  const [timed, setTimed] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [finished, setFinished] = useState<{ run: Run; seconds: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const saved = useRef(false);

  const limit = run ? run.questions.length * SECONDS_PER_QUESTION : 0;
  const elapsed = run ? Math.floor((now - run.started) / 1000) : 0;
  const left = limit - elapsed;

  useEffect(() => {
    if (!run?.timed) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [run]);
  useEffect(() => { if (run?.timed && left <= 0) finish(run); });

  function start(questions: ExamQuestion[], review: boolean) {
    saved.current = false;
    setFinished(null); setNow(Date.now());
    setRun({ questions, index: 0, picked: null, right: [], wrong: [], started: Date.now(), timed: timed && !review, review, topics: review ? [] : chosen });
  }
  function finish(r: Run) {
    if (saved.current) return;
    saved.current = true;
    // In a timed test, questions not reached count as wrong.
    const unanswered = r.questions.slice(r.index + (r.picked ? 1 : 0)).filter(() => r.timed);
    const wrong = [...r.wrong, ...unanswered];
    const seconds = Math.min(Math.floor((Date.now() - r.started) / 1000), r.timed ? r.questions.length * SECONDS_PER_QUESTION : Infinity);
    const total = r.timed ? r.questions.length : r.right.length + r.wrong.length;
    if (total) saveExam({ day: localDay(), topics: r.topics, score: r.right.length, total, seconds, timed: r.timed }, r.wrong, r.right);
    setFinished({ run: { ...r, wrong }, seconds });
    setRun(null);
  }
  function answer(option: string) {
    if (!run || run.picked) return;
    const q = run.questions[run.index], ok = option === q.answer;
    setRun({ ...run, picked: option, right: ok ? [...run.right, q.id] : run.right, wrong: ok ? run.wrong : [...run.wrong, q] });
  }
  function next() {
    if (!run) return;
    if (run.index + 1 >= run.questions.length) finish(run);
    else setRun({ ...run, index: run.index + 1, picked: null });
  }

  if (run) {
    const q = run.questions[run.index];
    return <section className={styles.card} aria-label="Practice test">
      <div className={styles.spread}>
        <h2>{run.review ? "Review mistakes" : "Practice test"}</h2>
        <span className={styles.muted}>{run.index + 1} / {run.questions.length}{run.timed && <> · <span className={styles.timer} data-low={left < 30} role="timer">{mmss(left)}</span></>}</span>
      </div>
      <p className={styles.question}>{q.prompt}</p>
      <div className={styles.options} role="group" aria-label="Answers">
        {q.options.map((o) => <button key={o} type="button" disabled={run.picked !== null && o !== run.picked && o !== q.answer}
          data-state={run.picked === null ? undefined : o === q.answer ? "right" : o === run.picked ? "wrong" : undefined} onClick={() => answer(o)}>{o}</button>)}
      </div>
      {run.picked !== null && <p className={styles.explain} data-right={run.picked === q.answer} role="status"><b>{run.picked === q.answer ? "Correct. " : `The answer is ${q.answer}. `}</b>{q.explain}</p>}
      <div className={styles.row}>
        {run.picked !== null && <button type="button" className={styles.primary} onClick={next}>{run.index + 1 >= run.questions.length ? "See my score" : "Next question"}</button>}
        <button type="button" className={styles.link} onClick={() => finish(run)}>End test</button>
      </div>
    </section>;
  }

  const recent = log.history.slice(-20);
  return <>
    {finished && <section className={styles.card} aria-label="Test result" role="status">
      <div className={styles.score}>
        <strong>{finished.run.right.length} / {finished.run.right.length + finished.run.wrong.length}</strong>
        <span>{Math.round((finished.run.right.length / Math.max(1, finished.run.right.length + finished.run.wrong.length)) * 100)}% · {mmss(finished.seconds)}</span>
      </div>
      {finished.run.wrong.length > 0 && <>
        <h2>Check these</h2>
        <ul className={styles.mistakes}>{finished.run.wrong.map((q) => <li key={q.id}><b>{q.prompt}</b><span>{q.answer}</span><small>{q.explain}</small></li>)}</ul>
      </>}
    </section>}

    <section className={styles.card} aria-labelledby="test-title">
      <h2 id="test-title">Practice test</h2>
      <p className={styles.muted}>Questions for school and first-year chemistry, built from the app&apos;s element and molecule data. Each answer comes with a short explanation.</p>
      <div className={styles.chips} role="group" aria-label="Topics">
        {topics.map((t) => <button key={t.id} type="button" aria-pressed={chosen.includes(t.id)} onClick={() => setChosen((c) => c.includes(t.id) ? c.filter((x) => x !== t.id) : [...c, t.id])}>{t.label}</button>)}
      </div>
      <div className={styles.chips} role="group" aria-label="Number of questions">
        {[10, 20, 30].map((n) => <button key={n} type="button" aria-pressed={length === n} onClick={() => setLength(n)}>{n} questions</button>)}
      </div>
      <button type="button" role="switch" aria-checked={timed} className={styles.switch} onClick={() => setTimed(!timed)}>
        <span>Timed: {SECONDS_PER_QUESTION} seconds a question ({mmss(length * SECONDS_PER_QUESTION)} in all)</span><i aria-hidden="true" />
      </button>
      <button type="button" className={styles.primary} disabled={!chosen.length} onClick={() => start(buildExam(chosen, length), false)}>Start test</button>
    </section>

    <section className={styles.card} aria-labelledby="mistakes-title">
      <div className={styles.spread}><h2 id="mistakes-title">My mistakes</h2><span className={styles.muted}>{log.mistakes.length}</span></div>
      {log.mistakes.length ? <>
        <p className={styles.muted}>Questions you got wrong. Answer one correctly in a review and it leaves the list.</p>
        <div className={styles.row}>
          <button type="button" className={styles.primary} onClick={() => start(shuffle(log.mistakes, Math.random).slice(0, 20).map((q) => ({ ...q, options: shuffle(q.options, Math.random) })), true)}>Review {Math.min(20, log.mistakes.length)}</button>
          <button type="button" className={styles.link} onClick={() => { if (window.confirm("Clear the mistakes list?")) clearMistakes(); }}>Clear list</button>
        </div>
      </> : <p className={styles.muted}>No mistakes saved. Questions you miss in a test appear here so you can practise them again.</p>}
    </section>

    <section className={styles.card} aria-labelledby="history-title">
      <div className={styles.spread}><h2 id="history-title">Score history</h2><span className={styles.muted}>{log.history.length} {log.history.length === 1 ? "test" : "tests"}</span></div>
      {recent.length ? <>
        <div className={styles.history} role="img" aria-label={`Last ${recent.length} scores: ${recent.map((r) => `${Math.round((r.score / r.total) * 100)}%`).join(", ")}`}>
          {recent.map((r, i) => <span key={i} style={{ height: `${Math.max(4, (r.score / r.total) * 100)}%` }} title={`${r.score}/${r.total}`} />)}
        </div>
        <p className={styles.muted}>Last test: {recent.at(-1)!.score}/{recent.at(-1)!.total} · best: {Math.round(Math.max(...log.history.map((r) => r.score / r.total)) * 100)}%</p>
      </> : <p className={styles.muted}>Finish a test to start your history.</p>}
    </section>
  </>;
}
