"use client";

import { useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/content/types";
import { clock, milestone, remainingMs, type PaperQuestion, type Sitting } from "@/lib/study/paperPractice";
import base from "../../examPrep.module.css";
import { QuestionCard, type Outcome } from "../QuestionCard";
import styles from "./papers.module.css";

export type PaperItem = { pq: PaperQuestion; question: Question };

/** The time now, refreshed every second while `enabled`, and straight away when the tab comes back into view. */
function useNow(enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [enabled]);
  return now;
}

/**
 * A paper in progress: the clock, a question navigator, one question at a time (every card stays mounted so nothing typed is lost when the
 * student moves around), flag-for-review and a finish step. The sitting is saved by the parent after every change, and the clock is worked
 * out from the saved start time, so reloading the page loses neither answers nor time.
 */
export function PaperRun({ sitting, items, onAnswer, onFlag, onMove, onFinish, onDiscard }: {
  sitting: Sitting;
  items: PaperItem[];
  onAnswer: (item: PaperItem, outcome: Outcome) => void;
  onFlag: (id: string) => void;
  onMove: (index: number) => void;
  onFinish: () => void;
  onDiscard: () => void;
}) {
  const timed = sitting.minutes !== null;
  const now = useNow(timed);
  const remaining = remainingMs(sitting, now);
  const current = Math.min(sitting.current, items.length - 1);
  // Questions answered before a reload have no card state left to show; they get a short summary instead, so they cannot be answered twice.
  const [restored] = useState(() => new Set(Object.keys(sitting.answers)));
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const focusRef = useRef<HTMLParagraphElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (remaining === 0) onFinish(); }, [remaining, onFinish]);

  const answered = items.filter(({ pq }) => sitting.answers[pq.id]).length;
  const flagged = sitting.flagged.length;
  const unanswered = items.length - answered;
  const total = items.reduce((sum, { pq }) => sum + pq.marks, 0);
  const low = remaining !== null && remaining <= 300_000;

  const go = (index: number) => {
    onMove(index);
    setConfirming(false);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    topRef.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    requestAnimationFrame(() => focusRef.current?.focus({ preventScroll: true }));
  };
  const tryFinish = () => { if (unanswered === 0 && flagged === 0) onFinish(); else setConfirming(true); };
  const unansweredNumbers = items.flatMap(({ pq }, index) => (sitting.answers[pq.id] ? [] : [index + 1]));
  const flaggedNumbers = items.flatMap(({ pq }, index) => (sitting.flagged.includes(pq.id) ? [index + 1] : []));

  return <div className={styles.stack} ref={topRef} style={{ scrollMarginTop: 80 }}>
    <div className={styles.runHead}>
      <div>
        <strong>{items.length} questions · {total} marks</strong>
        <small>{answered} of {items.length} answered{flagged ? ` · ${flagged} flagged` : ""}</small>
      </div>
      {timed
        ? <div className={styles.clock} role="timer" aria-label="Time left" data-low={low}><span>Time left</span><b>{clock(remaining ?? 0)}</b>{low && remaining !== 0 && <small>{milestone(remaining)}</small>}</div>
        : <span className={styles.untimed}>Untimed: no clock</span>}
    </div>
    <p className={styles.srOnly} role="status" aria-live="polite">{milestone(remaining)}</p>
    {sitting.note && <p className={styles.note}>{sitting.note}</p>}

    <nav className={styles.navBox} aria-label="Question navigator">
      <h3>Questions</h3>
      <ol className={styles.navList}>
        {items.map(({ pq }, index) => {
          const done = Boolean(sitting.answers[pq.id]), marked = sitting.flagged.includes(pq.id);
          return <li key={pq.id}>
            <button type="button" className={styles.navBtn} data-answered={done} data-flagged={marked} aria-current={index === current ? "step" : undefined}
              aria-label={`Question ${index + 1}, ${pq.marks} ${pq.marks === 1 ? "mark" : "marks"}, ${done ? "answered" : "not answered"}${marked ? ", flagged for review" : ""}`} onClick={() => go(index)}>
              {index + 1}{(done || marked) && <i aria-hidden="true">{done ? "✓" : ""}{marked ? "⚑" : ""}</i>}
            </button>
          </li>;
        })}
      </ol>
      <p className={styles.legend}>✓ answered · ⚑ flagged for review · a dashed border also marks a flagged question.</p>
    </nav>

    <div className={styles.questionTools}>
      <p className={styles.focusTarget} tabIndex={-1} ref={focusRef}>Question {current + 1} of {items.length}{sitting.flagged.includes(items[current].pq.id) ? " · flagged for review" : ""}</p>
      <button type="button" className={`button ${styles.flagBtn}`} aria-pressed={sitting.flagged.includes(items[current].pq.id)} onClick={() => onFlag(items[current].pq.id)}>⚑ Flag for review</button>
    </div>

    {items.map((item, index) => <div key={item.pq.id} hidden={index !== current}>
      {restored.has(item.pq.id)
        ? <div className={styles.restored}>
          <p><b>Question {index + 1}: you answered this before the page was reloaded.</b></p>
          <p>You scored {sitting.answers[item.pq.id].score} of {item.pq.marks}. The explanation is in your results at the end.</p>
        </div>
        : <QuestionCard question={item.question} number={index + 1} hints={false} retry={false} onDone={(outcome) => onAnswer(item, outcome)} />}
    </div>)}

    <div className={styles.pager}>
      <button type="button" className="button" disabled={current === 0} onClick={() => go(current - 1)}>← Previous</button>
      <button type="button" className="button" disabled={current === items.length - 1} onClick={() => go(current + 1)}>Next →</button>
    </div>

    {discarding
      ? <section className={styles.confirm} aria-labelledby="paper-discard">
        <h3 id="paper-discard">Stop without saving?</h3>
        <p>The paper will be thrown away and left out of your history. The answers you have already given still count in your practice record.</p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={() => setDiscarding(false)}>Keep going</button>
          <button type="button" className="button primary" onClick={onDiscard}>Stop and discard</button>
        </div>
      </section>
      : confirming
      ? <section className={styles.confirm} aria-labelledby="paper-confirm">
        <h3 id="paper-confirm">Finish the paper?</h3>
        <p>
          {unanswered > 0 && <>Not answered yet: {unansweredNumbers.join(", ")}. A question left blank scores no marks. </>}
          {flagged > 0 && <>Flagged for review: {flaggedNumbers.join(", ")}. </>}
          Once you finish you cannot change your answers.
        </p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={() => { setConfirming(false); const first = unansweredNumbers[0] ?? flaggedNumbers[0]; if (first) go(first - 1); }}>Keep working</button>
          <button type="button" className="button primary" onClick={onFinish}>Finish and see my marks</button>
        </div>
      </section>
      : <div className={base.strip}>
        <div><span className="eyebrow">When you are ready</span><strong>Finish and see your marks</strong><small>{unanswered === 0 ? "Every question is answered." : `${unanswered} not answered yet.`} Answers are saved as you go.</small></div>
        <div className={styles.actions}>
          <button type="button" className="button primary" onClick={tryFinish}>Finish the paper</button>
          <button type="button" className={styles.linkButton} onClick={() => setDiscarding(true)}>Stop without saving</button>
        </div>
      </div>}
  </div>;
}
