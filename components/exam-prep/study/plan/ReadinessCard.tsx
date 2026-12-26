"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useProgress } from "@/lib/content/progress";
import { leavesOf } from "@/lib/content/syllabus";
import { studyHref } from "@/lib/exam-prep/study";
import type { StudyContext } from "@/lib/study/context";
import { estimateReadiness, minAnswers, qualityWeights, type RaiseKind } from "@/lib/study/readiness";
import { FeatureGate } from "../FeatureGate";
import styles from "./selfAssessment.module.css";
import { usePracticeDates } from "./usePracticeDates";

const kindWords: Record<RaiseKind, string> = { practise: "Practise", revise: "Revise", refresh: "Refresh" };
const pct = (value: number | null) => (value === null ? "not measured" : `${Math.round(value * 100)}%`);

/**
 * The exam readiness estimate: one number from the student's own practice, with the working shown, a bar per unit and the
 * three changes that would raise it most. Part of a subject pass: free students see the FeatureGate card instead.
 * Mount on the Plan screen (?view=plan) with the study context.
 */
export function ReadinessCard({ ctx }: { ctx: StudyContext }) {
  return <FeatureGate ctx={ctx} feature="readiness" pitch="Exam readiness turns everything you have practised into one honest estimate: how much of the syllabus you have covered, how accurately, how recently and how you did in topic checks, with the working shown and the three changes that would raise it most.">
    <ReadinessBody ctx={ctx} />
  </FeatureGate>;
}

function ReadinessBody({ ctx }: { ctx: StudyContext }) {
  const progress = useProgress(ctx.userId);
  const { dates, since } = usePracticeDates(ctx.userId, progress);
  const [now] = useState(() => Date.now());
  const result = useMemo(() => estimateReadiness(progress, ctx.syllabus, { dates, now }), [progress, ctx.syllabus, dates, now]);
  const href = (slug: string) => studyHref({ ...ctx.course, topic: slug });
  const { working } = result;
  const header = <>
    <span className="eyebrow">Exam readiness</span>
    <h3>How ready you are, as an estimate</h3>
  </>;
  const honest = <p className={styles.note}><b>An estimate from your own practice, not a predicted grade.</b> It only knows what you have answered on LearnerKits. It says nothing about how an exam board will mark your paper.</p>;

  if (!result.ready) {
    const first = leavesOf(ctx.syllabus)[0];
    return <section className={styles.card} aria-label="Exam readiness">
      {header}
      <div className={styles.empty} role="status">
        <strong>Answer {minAnswers} questions and this will have an estimate.</strong>
        {result.answers === 0 ? "You have not answered any yet." : `You have answered ${result.answers} so far: ${result.answersNeeded} more to go.`}
        {first && <div><Link className="button primary" href={href(first.slug)}>Start practising →</Link></div>}
      </div>
      {honest}
    </section>;
  }

  const rough = result.answers < 40;
  const sinceText = since === null ? null : new Date(since).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const unitName = (unit: { ref?: string; title: string }) => `${unit.ref ? `${unit.ref}. ` : ""}${unit.title}`;
  const used = (["accuracy", "checks", "recency"] as const).filter((key) => working.weights[key] > 0);

  return <section className={styles.card} aria-label="Exam readiness">
    {header}
    <div className={styles.big} aria-live="polite">
      <span className={styles.percent}>{result.percent}%</span>
      <span className={styles.band}>{result.band}</span>
    </div>
    <div className={`${styles.bar} ${styles.barLarge}`} role="progressbar" aria-label="Estimated exam readiness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.percent}><span style={{ width: `${result.percent}%` }} /></div>
    <p className={styles.lead}>
      Built from <b>{result.answers}</b> {result.answers === 1 ? "answer" : "answers"} across {result.practised} of {working.counted} {working.counted === 1 ? "subtopic" : "subtopics"}.
      {rough && " That is still a small amount of practice, so this is a rough first estimate."}
    </p>
    {honest}

    <div className={styles.section}>
      <h4>By unit</h4>
      <ul className={styles.units} aria-label="Estimated readiness for each unit">
        {result.units.map((unit) => {
          const value = Math.round(unit.working.readiness);
          return <li key={unit.slug} className={styles.unitRow}>
            <span className={styles.unitName}>{unitName(unit)}</span>
            {unit.counted === 0
              ? <span className={styles.unitNone}>No practice questions in this unit yet.</span>
              : <>
                <div className={styles.bar} role="progressbar" aria-label={`${unitName(unit)} readiness`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ width: `${value}%` }} /></div>
                <span className={styles.unitValue}>{value}%</span>
              </>}
          </li>;
        })}
      </ul>
    </div>

    <div className={styles.section}>
      <h4>Three things that would raise it most</h4>
      {result.raisers.length === 0
        ? <p className={styles.lead}>Nothing stands out: every subtopic is covered, accurate and fresh.</p>
        : <ol className={styles.raise}>
          {result.raisers.map((item) => <li key={item.slug}>
            <div className={styles.raiseTop}>
              <Link className={styles.next} href={href(item.slug)}>{kindWords[item.kind]}: {item.title} <span aria-hidden="true">→</span></Link>
              <span className={styles.gain}>{item.gain < 0.5 ? "under 1 point" : `about +${Math.round(item.gain)} ${Math.round(item.gain) === 1 ? "point" : "points"}`}</span>
            </div>
            <span className={styles.reason}>{item.unit}. {item.why}</span>
          </li>)}
        </ol>}
      <p className={styles.legend}>Each gain assumes you answer the extra questions about as accurately as you do now.</p>
    </div>

    <details className={styles.details}>
      <summary>How this is worked out</summary>
      <p>The estimate is <b>coverage × quality</b>, worked out from your own practice records only.</p>
      <ul className={styles.working}>
        <li>
          <strong>Coverage: {pct(working.coverage)}</strong>
          <span>About {working.covered.toFixed(1)} of {working.counted} subtopics covered. A lesson counts as covered once you have solved half of its questions; a subtopic you have not started counts as zero.</span>
        </li>
        <li>
          <strong>Accuracy: {pct(working.accuracy)}</strong>
          <span>How many of your last ten answers in each lesson were fully right, across {working.windowAnswers} answers.</span>
        </li>
        <li>
          <strong>Topic checks: {working.checks === null ? "none taken yet, so left out" : pct(working.checks)}</strong>
          <span>{working.checks === null ? "Take a topic check in any subtopic to add this." : `Your latest check score, averaged over ${working.checked} ${working.checked === 1 ? "subtopic" : "subtopics"}.`}</span>
        </li>
        <li>
          <strong>Recency: {working.recency === null ? "no dates yet, so left out" : pct(working.recency)}</strong>
          <span>{working.recency === null ? "Practice dates are recorded as you answer." : `Full marks if you practised a subtopic in the last week, then 1 point lower for each extra day, down to 20%. Averaged over ${working.dated} ${working.dated === 1 ? "subtopic" : "subtopics"} with a recorded date.`}</span>
        </li>
        <li>
          <strong>Quality: {pct(working.quality)}</strong>
          <span>A weighted mix of the parts above that could be measured: {used.map((key) => `${key === "checks" ? "topic checks" : key} ${Math.round(working.weights[key])}%`).join(", ")} (the usual weights are accuracy {qualityWeights.accuracy}, topic checks {qualityWeights.checks} and recency {qualityWeights.recency}, shared out among whatever has data).</span>
        </li>
        <li>
          <strong className={styles.sum}>Estimate: {pct(working.coverage)} × {pct(working.quality)} = {result.percent}%</strong>
          <span>Figures are rounded. Bands: under 20% just starting, 20 to 39% early stages, 40 to 59% building up, 60 to 79% well on the way, 80% and over well prepared.</span>
        </li>
      </ul>
      <p>{result.uncounted > 0 ? `${result.uncounted} ${result.uncounted === 1 ? "subtopic has" : "subtopics have"} no practice questions yet and ${result.uncounted === 1 ? "is" : "are"} not counted. ` : ""}{sinceText ? `Practice dates have been recorded since ${sinceText}; earlier practice has no date and is left out of the recency part.` : "Practice that has no recorded date is left out of the recency part."}</p>
    </details>
  </section>;
}
