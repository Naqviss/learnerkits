"use client";

import Link from "next/link";
import { useMemo } from "react";
import { displayAnswer } from "@/lib/content/check";
import { leavesOf, unitsOf } from "@/lib/content/syllabus";
import type { Question } from "@/lib/content/types";
import { studyHref } from "@/lib/exam-prep/study";
import type { StudyContext } from "@/lib/study/context";
import { duration, paperKinds, scopeLabel, summarise, type PaperSetup, type Sitting } from "@/lib/study/paperPractice";
import base from "../../examPrep.module.css";
import { RichLine } from "../RichText";
import type { PaperItem } from "./PaperRun";
import styles from "./papers.module.css";

const level = (percent: number) => (percent >= 70 ? "high" : percent >= 40 ? "mid" : "low");
const marksWord = (n: number) => `${n} ${n === 1 ? "mark" : "marks"}`;

/** What a full-mark answer looks like, shown under a question the student lost marks on. */
function FullMarks({ question }: { question: Question }) {
  if (question.type === "mcq") {
    return <div>
      <p className={styles.label}>The options, in the order the author wrote them</p>
      <ul>{question.options.map((option, index) => <li key={index} className={index === question.answer ? styles.correct : undefined}>{"ABCD"[index]}. <RichLine text={option} />{index === question.answer && " (correct)"}</li>)}</ul>
    </div>;
  }
  if (question.type === "numeric") {
    return <div>
      <p><span className={styles.label}>Answer </span><span className={styles.correct}>{displayAnswer(question)}{question.unit ? ` ${question.unit}` : ""}</span></p>
      <p className={styles.label}>Working</p>
      <ol>{question.working.map((line) => <li key={line}><RichLine text={line} /></li>)}</ol>
    </div>;
  }
  return <div>
    <p className={styles.label}>Mark scheme</p>
    <ul>{question.points.map((point, index) => <li key={index}><RichLine text={point.text} /></li>)}</ul>
    <p className={styles.label} style={{ marginTop: 8 }}>A full-mark answer</p>
    <p><RichLine text={question.model} /></p>
  </div>;
}

/** The results of a finished paper: marks, time, unit breakdown, the questions that lost marks and where to practise next. */
export function PaperResult({ ctx, sitting, items, onDone, onAgain }: { ctx: StudyContext; sitting: Sitting; items: PaperItem[]; onDone: () => void; onAgain: (setup: PaperSetup) => void }) {
  const summary = useMemo(() => summarise(sitting), [sitting]);
  const { syllabus, course } = ctx;
  const unitTitle = useMemo(() => new Map(unitsOf(syllabus).map((unit) => [unit.slug, `${unit.ref ? `${unit.ref}. ` : ""}${unit.title}`])), [syllabus]);
  const leafTitle = useMemo(() => new Map(leavesOf(syllabus).map((leaf) => [leaf.slug, leaf.title])), [syllabus]);
  const byId = useMemo(() => new Map(items.map((item) => [item.pq.id, item])), [items]);
  const unitOrder = useMemo(() => unitsOf(syllabus).map((unit) => unit.slug), [syllabus]);
  const byUnit = [...summary.byUnit].sort((a, b) => unitOrder.indexOf(a.unit) - unitOrder.indexOf(b.unit));
  const kind = paperKinds.find((item) => item.id === sitting.setup.kind)?.label ?? "Paper";
  const timedOut = sitting.minutes !== null && summary.seconds >= sitting.minutes * 60 && summary.unanswered > 0;
  const full = summary.lost.length === 0;

  return <div className={styles.stack}>
    <section className={base.panel} aria-labelledby="paper-result" aria-live="polite">
      <div className={base.panelTop}><h3 id="paper-result">Your marks</h3><span className={base.badge}>LearnerKits practice paper</span></div>
      <div className={styles.resultTop}>
        <p className={styles.score}>{summary.earned} / {summary.available}<small>{summary.percent}%</small></p>
        <dl className={styles.factList}>
          <div><dt>Time used:</dt><dd>{duration(summary.seconds)}{sitting.minutes === null ? " (untimed)" : ` of ${sitting.minutes} min`}</dd></div>
          <div><dt>Answered:</dt><dd>{summary.answered} of {sitting.questions.length} questions</dd></div>
          <div><dt>Paper:</dt><dd>{kind} · {scopeLabel(sitting.setup, syllabus)}</dd></div>
        </dl>
      </div>
      {timedOut && <p className={styles.note} style={{ marginTop: 12 }}>Time ran out with {summary.unanswered} {summary.unanswered === 1 ? "question" : "questions"} not answered. They score no marks here.</p>}
      {sitting.note && <p className={styles.fine} style={{ marginTop: 10 }}>{sitting.note}</p>}
      <p className={styles.fine} style={{ marginTop: 10 }}>This is your mark on LearnerKits’ own practice questions, not an official paper and not a predicted grade. A question left blank scores nothing.</p>
    </section>

    <section className={base.panel} aria-labelledby="paper-units">
      <div className={base.panelTop}><h3 id="paper-units">By unit</h3></div>
      <ul className={styles.unitList}>{byUnit.map((unit) => {
        const percent = unit.available ? Math.round((unit.earned / unit.available) * 100) : 0;
        return <li key={unit.unit} className={styles.unitRow}>
          <b>{unitTitle.get(unit.unit) ?? unit.unit}</b>
          <span>{unit.earned} / {unit.available} · {percent}%</span>
          <span className={styles.bar} role="progressbar" aria-label={`${unitTitle.get(unit.unit) ?? unit.unit}: ${percent}% of marks`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i data-level={level(percent)} style={{ width: `${percent}%` }} /></span>
          <small>{unit.questions} {unit.questions === 1 ? "question" : "questions"}, {unit.answered} answered</small>
        </li>;
      })}</ul>
    </section>

    <section className={base.panel} aria-labelledby="paper-lost">
      <div className={base.panelTop}><h3 id="paper-lost">Where you lost marks</h3>{!full && <span className={base.badge}>{summary.lost.length} {summary.lost.length === 1 ? "question" : "questions"}</span>}</div>
      {full
        ? <p>You scored full marks on every question. Try a longer paper or a different style.</p>
        : <div className={styles.lostList}>{summary.lost.map((lost) => {
          const item = byId.get(lost.question.id);
          if (!item) return null;
          return <details key={lost.question.id} className={styles.lostItem}>
            <summary>
              <b>Q{lost.number}</b>
              <span className={styles.words}><RichLine text={item.question.q} /></span>
              <span className={styles.loss}>{lost.answered ? `${lost.earned} of ${lost.question.marks}` : "Not answered"} (−{marksWord(lost.lost)})</span>
            </summary>
            <div className={styles.lostBody}>
              <p className={styles.label}>{leafTitle.get(lost.question.leaf) ?? "Subtopic"}</p>
              <FullMarks question={item.question} />
              <p className={styles.why}><RichLine text={item.question.why} /></p>
            </div>
          </details>;
        })}</div>}
    </section>

    {summary.revise.length > 0 && <section className={base.panel} aria-labelledby="paper-revise">
      <div className={base.panelTop}><h3 id="paper-revise">Practise these topics</h3></div>
      <p>The subtopics where most marks went, biggest loss first.</p>
      <ul className={styles.reviseList}>{summary.revise.slice(0, 6).map((entry) => <li key={entry.leaf}>
        <Link href={studyHref({ ...course, topic: entry.leaf })}>{leafTitle.get(entry.leaf) ?? entry.leaf} →</Link>
        <span>{marksWord(entry.lost)} lost across {entry.questions} {entry.questions === 1 ? "question" : "questions"}</span>
      </li>)}</ul>
    </section>}

    <div className={styles.actions}>
      <button type="button" className="button primary" onClick={onDone}>Sit another paper</button>
      <button type="button" className="button" onClick={() => onAgain(sitting.setup)}>Sit this paper again</button>
    </div>
  </div>;
}
