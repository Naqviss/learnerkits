"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useProgress } from "@/lib/content/progress";
import { leavesOf, unitsOf } from "@/lib/content/syllabus";
import { studyHref } from "@/lib/exam-prep/study";
import { cleanChecklist, compareWithPractice, emptyChecklist, filterNames, filterUnits, ratingInfo, ratingOrder, storeName, summarise, toggleRating, type ChecklistRecord, type Filter, type Rating } from "@/lib/study/checklist";
import type { StudyContext } from "@/lib/study/context";
import { leafGap } from "@/lib/study/gaps";
import { useStudyStore } from "@/lib/study/store";
import styles from "./selfAssessment.module.css";
import { usePracticeDates } from "./usePracticeDates";

const filters: Filter[] = ["all", "attention", "unrated"];

/**
 * The syllabus checklist: every subtopic of the board's syllabus with a red / amber / green self-rating the student sets,
 * saved in their own browser per syllabus, filterable, with a hint when a rating and their practice disagree.
 * Free in board courses; a no-board package has no board syllabus to tick off, so it renders nothing there.
 * Mount on the Plan screen (?view=plan) with the study context.
 */
export function Checklist({ ctx }: { ctx: StudyContext }) {
  if (!ctx.can("checklist")) return null;
  return <ChecklistBody ctx={ctx} />;
}

function ChecklistBody({ ctx }: { ctx: StudyContext }) {
  const [saved, setSaved] = useStudyStore<ChecklistRecord>(ctx.userId, storeName(ctx.syllabus.id), emptyChecklist);
  const progress = useProgress(ctx.userId);
  const { dates } = usePracticeDates(ctx.userId, progress);
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>("all");
  const record = useMemo(() => cleanChecklist(saved), [saved]);
  const units = useMemo(() => unitsOf(ctx.syllabus), [ctx.syllabus]);
  const leaves = useMemo(() => leavesOf(ctx.syllabus), [ctx.syllabus]);
  const summary = summarise(leaves, record);
  const shown = filterUnits(units, record, filter);
  const shownCount = shown.reduce((sum, unit) => sum + unit.leaves.length, 0);
  const rate = (slug: string, rating: Rating) => setSaved((previous) => toggleRating(cleanChecklist(previous), slug, rating));

  return <section className={styles.card} aria-label="Syllabus checklist">
    <span className="eyebrow">Syllabus checklist</span>
    <h3>How well do you know each subtopic?</h3>
    <p className={styles.lead}>Rate every subtopic of the {ctx.syllabus.title} syllabus honestly: red if you are not there yet, amber if you partly know it, green if you are confident. Your ratings are saved in this browser. Where your practice tells a different story, it will say so.</p>

    <ul className={styles.tally} aria-label="Your ratings so far">
      <li><span className={styles.shape} aria-hidden="true">{ratingInfo.green.shape}</span><b>{summary.green}</b> green</li>
      <li><span className={styles.shape} aria-hidden="true">{ratingInfo.amber.shape}</span><b>{summary.amber}</b> amber</li>
      <li><span className={styles.shape} aria-hidden="true">{ratingInfo.red.shape}</span><b>{summary.red}</b> red</li>
      <li><span className={styles.shape} aria-hidden="true">○</span><b>{summary.unrated}</b> not rated yet</li>
    </ul>

    <div className={styles.filters} role="group" aria-label="Show subtopics">
      {filters.map((name) => <button key={name} type="button" className={styles.chip} aria-pressed={filter === name} onClick={() => setFilter(name)}>{filterNames[name]}</button>)}
    </div>
    <p className={styles.status} role="status" aria-live="polite">
      {filter === "all" ? `Showing all ${summary.total} subtopics.` : `Showing ${shownCount} of ${summary.total} subtopics.`}
    </p>

    {shown.length === 0 && <p className={styles.empty}>{filter === "attention" ? "No subtopic is rated red or amber. Rate some, or switch to All." : "Every subtopic has a rating."}</p>}

    {shown.map((unit) => <div key={unit.slug} className={styles.group} role="group" aria-labelledby={`check-${unit.slug}`}>
      <div className={styles.groupHead}><h4 id={`check-${unit.slug}`}>{unit.ref ? `${unit.ref}. ` : ""}{unit.title}</h4><small>{unit.leaves.length} {unit.leaves.length === 1 ? "subtopic" : "subtopics"}</small></div>
      <ul className={styles.items}>
        {unit.leaves.map((leaf) => {
          const current = record.ratings[leaf.slug];
          const hint = current ? compareWithPractice(current, leafGap(progress, ctx.syllabus, leaf, { dates, now })) : null;
          return <li key={leaf.slug} className={styles.item}>
            <div className={styles.itemMain}>
              <span className={styles.name}>
                {leaf.ref ? `${leaf.ref} ` : ""}{leaf.title}
                <small><Link href={studyHref({ ...ctx.course, topic: leaf.slug })}>Open the lesson <span aria-hidden="true">→</span><span className={styles.srOnly}> for {leaf.title}</span></Link></small>
              </span>
              <fieldset className={styles.rate}>
                <legend className={styles.srOnly}>How confident are you about {leaf.title}?</legend>
                {ratingOrder.map((rating) => <button key={rating} type="button" className={styles.rateBtn} data-rating={rating} aria-pressed={current === rating} onClick={() => rate(leaf.slug, rating)}>
                  <span className={styles.shape} aria-hidden="true">{ratingInfo[rating].shape}</span>{ratingInfo[rating].label}<span className={styles.srOnly}> ({ratingInfo[rating].word.toLowerCase()})</span>
                </button>)}
              </fieldset>
            </div>
            {hint && <p className={styles.hint} data-kind={hint.kind}><b><span aria-hidden="true">{hint.kind === "overconfident" ? "⚠" : "↑"}</span> Compare with practice:</b> <span>{hint.text}</span></p>}
          </li>;
        })}
      </ul>
    </div>)}

    <p className={styles.legend}>Not yet = red (✕), partly = amber (◐), confident = green (✓). Press a rating again to clear it.</p>
  </section>;
}
