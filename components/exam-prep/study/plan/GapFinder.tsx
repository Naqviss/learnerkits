"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { useProgress } from "@/lib/content/progress";
import { leavesOf } from "@/lib/content/syllabus";
import { studyHref } from "@/lib/exam-prep/study";
import type { StudyContext } from "@/lib/study/context";
import { graceDays, rankGaps, solidFrom, totalAttempts, type GapState, type LeafGap } from "@/lib/study/gaps";
import { isFreeLeaf } from "../access";
import styles from "./selfAssessment.module.css";
import { usePracticeDates } from "./usePracticeDates";

/** Each state has a shape and a word as well as a colour, so it never depends on colour alone. */
const states: Record<GapState, { shape: string; word: string }> = {
  shaky: { shape: "▲", word: "Shaky" },
  slipping: { shape: "↘", word: "Slipping" },
  early: { shape: "◔", word: "Just started" },
  new: { shape: "○", word: "Not started" },
  secure: { shape: "✓", word: "Secure" },
};
const order: GapState[] = ["shaky", "slipping", "early", "new", "secure"];
const topCount = 5;

/**
 * The gap finder: ranks the subtopics of the student's syllabus by how much help they need, from their own practice
 * (answers, accuracy, topic checks and how long since they last practised), says why in plain words and links to each.
 * Free for everyone. Mount on the Plan screen (?view=plan) with the study context.
 */
export function GapFinder({ ctx }: { ctx: StudyContext }) {
  const progress = useProgress(ctx.userId);
  const { dates, since } = usePracticeDates(ctx.userId, progress);
  const [now] = useState(() => Date.now());
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const canFull = ctx.can("fullCourse");

  const ranked = useMemo(() => rankGaps(progress, ctx.syllabus, {
    dates, now,
    // A student without the full course is only sent to subtopics they can open (plus any they already practised).
    include: (leaf) => canFull || isFreeLeaf(leaf) || leaf.concepts.some((id) => (progress.concepts[id]?.attempts ?? 0) > 0),
  }), [progress, ctx.syllabus, dates, now, canFull]);
  const answers = totalAttempts(progress, ctx.syllabus);
  const href = (leaf: LeafGap["leaf"]) => studyHref({ ...ctx.course, topic: leaf.slug });

  const header = <>
    <span className="eyebrow">Gap finder</span>
    <h3>Where you need help most</h3>
  </>;

  if (answers === 0) {
    const first = leavesOf(ctx.syllabus).find((leaf) => ranked.some((gap) => gap.slug === leaf.slug));
    return <section className={styles.card} aria-label="Gap finder">
      {header}
      <div className={styles.empty}>
        <strong>Answer 10 questions and this will have something to say.</strong>
        It works from your own answers, so it needs some. Practise any subtopic, then come back to see where you need help first.
        {first && <div><Link className="button primary" href={href(first)}>Start with {first.title} →</Link></div>}
      </div>
    </section>;
  }

  const needHelp = ranked.filter((gap) => gap.state !== "secure");
  const top = needHelp.slice(0, topCount);
  const rest = ranked.filter((gap) => !top.includes(gap));
  const tally = order.map((state) => ({ state, count: ranked.filter((gap) => gap.state === state).length })).filter((item) => item.count > 0);
  const sinceText = since === null ? null : new Date(since).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return <section className={styles.card} aria-label="Gap finder">
    {header}
    <p className={styles.lead}>
      Ranked from your own practice: <b>{answers}</b> {answers === 1 ? "answer" : "answers"} so far.
      {answers < 10 && " That is not many yet, so treat this as a first look; it gets more reliable as you practise."}
    </p>
    <ul className={styles.counts} aria-label="Subtopics by state">
      {tally.map(({ state, count }) => <li key={state}><span aria-hidden="true">{states[state].shape}</span><b>{count}</b> {states[state].word.toLowerCase()}</li>)}
    </ul>

    {top.length === 0
      ? <p className={styles.note} role="status"><b>Nothing is shaky or slipping.</b> Everything you have tried is secure. Open a subtopic you have not started to keep going.</p>
      : <ol className={styles.rows} aria-label="The subtopics that need most help">{top.map((gap) => <Row key={gap.slug} gap={gap} href={href(gap.leaf)} />)}</ol>}

    {rest.length > 0 && <>
      <div className={styles.actions}>
        <button type="button" className="button" aria-expanded={showAll} aria-controls={listId} onClick={() => setShowAll((open) => !open)}>
          {showAll ? "Show fewer" : `See all ${ranked.length} subtopics`}
        </button>
      </div>
      <div id={listId} hidden={!showAll}>
        {showAll && <ol className={`${styles.rows} ${styles.more}`} aria-label="Every other subtopic, most help needed first">{rest.map((gap) => <Row key={gap.slug} gap={gap} href={href(gap.leaf)} />)}</ol>}
      </div>
    </>}

    <details className={styles.details}>
      <summary>How this is ranked</summary>
      <ul>
        <li><b>Shaky</b>: your last ten answers in the subtopic, or your latest topic check, are under {solidFrom}% right. These come first, the weakest first.</li>
        <li><b>Slipping</b>: you did well ({solidFrom}% or more) but have not practised it for a while. A simple rule of thumb: more than {graceDays(80)} days if you were at 80% or better, more than {graceDays(60)} days if you were at {solidFrom} to 79%. It is a nudge to refresh what you knew, not a measurement of your memory.</li>
        <li><b>Just started</b>: fewer than four recent answers, which is too few to judge. <b>Not started</b>: no answers yet, listed in syllabus order.</li>
        <li><b>Secure</b>: {solidFrom}% or more and practised recently enough. These come last.</li>
      </ul>
      <p>{sinceText ? `LearnerKits began recording practice dates on ${sinceText}. Practice from before then has no date, so it is never called slipping.` : "Practice dates are recorded as you answer. Practice that has no date is never called slipping."} Subtopics with no practice questions yet are not listed.</p>
    </details>
  </section>;
}

function Row({ gap, href }: { gap: LeafGap; href: string }) {
  const info = states[gap.state];
  return <li className={styles.row} data-state={gap.state}>
    <div className={styles.rowTop}>
      <span className={styles.title}>{gap.leaf.ref ? `${gap.leaf.ref} ` : ""}{gap.leaf.title}<span className={styles.unit}>{gap.leaf.unit.title}</span></span>
      <span className={styles.badge} data-state={gap.state}><span aria-hidden="true">{info.shape}</span>{info.word}</span>
    </div>
    <p className={styles.reason}>{gap.reason}</p>
    <Link className={styles.next} href={href}>{gap.action} <span aria-hidden="true">→</span><span className={styles.srOnly}> Open {gap.leaf.title}</span></Link>
  </li>;
}
