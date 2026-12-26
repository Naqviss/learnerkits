"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useProgress } from "@/lib/content/progress";
import { leavesOf } from "@/lib/content/syllabus";
import { getSubject } from "@/lib/exam-prep/catalog";
import { studyHref } from "@/lib/exam-prep/study";
import type { StudyContext } from "@/lib/study/context";
import { weakestLeaves } from "@/lib/study/gaps";
import { useStudyStore } from "@/lib/study/store";
import { cleanExams, examsForSubject, examStore, todayPlan, type ExamEntry, type PlanItem, type WeakLeaf } from "@/lib/study/timetable";
import base from "../../examPrep.module.css";
import { isFreeLeaf } from "../access";
import styles from "./timetable.module.css";
import { usePracticeDates } from "./usePracticeDates";
import { useToday } from "./useToday";

const actionLabel: Record<PlanItem["id"], string> = { continue: "Open it →", revisit: "Revisit it →", timed: "Set up a paper →" };

/**
 * A short list (at most four items) of what to do today, each with its reason: carry on with the next unfinished subtopic, look again at
 * one weak or slipping subtopic, and a short timed set when an exam in this subject is near. It is worked out from the student's own
 * answers and the exam dates they typed in, and says so plainly when there is too little to go on. Free; mount it on the Plan screen.
 *
 * `weak` is optional: pass the result of weakestLeaves() from lib/study/gaps.ts to share one ranking with the gap finder; when it is
 * left out the plan asks for that ranking itself (with last-practised dates, so slipping subtopics can show).
 */
export function TodayPlan({ ctx, weak }: { ctx: StudyContext; weak?: readonly WeakLeaf[] }) {
  const { syllabus, userId } = ctx;
  const now = useToday();
  const progress = useProgress(userId);
  const { dates } = usePracticeDates(userId, progress);
  const [stored] = useStudyStore<ExamEntry[]>(userId, examStore.name, examStore.initial);
  const subjectName = getSubject(ctx.course.subject)?.name ?? (syllabus.subject === "physics" ? "Physics" : "Chemistry");
  const fullCourse = ctx.can("fullCourse");
  const leaves = useMemo(() => (fullCourse ? leavesOf(syllabus) : leavesOf(syllabus).filter(isFreeLeaf)), [syllabus, fullCourse]);
  const exams = useMemo(() => examsForSubject(cleanExams(stored), subjectName), [stored, subjectName]);
  const ranking = useMemo(
    () => weak ?? weakestLeaves(progress, syllabus, 6, { dates, now: now.getTime(), include: fullCourse ? undefined : isFreeLeaf }),
    [weak, progress, syllabus, dates, now, fullCourse],
  );
  const plan = useMemo(
    () => todayPlan({ leaves, progress, weak: ranking, exams, now, canTimed: ctx.can("paperPractice") }),
    [leaves, progress, ranking, exams, now, ctx],
  );
  const hrefOf = (item: PlanItem) => (item.id === "timed" ? studyHref({ ...ctx.course, view: "papers" }) : studyHref({ ...ctx.course, topic: item.leaf }));

  return <section className={base.panel} aria-labelledby="today-plan-title">
    <div className={base.panelTop}>
      <h3 id="today-plan-title">Today’s plan</h3>
      <span className={base.badge}>{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span>
    </div>
    <div className={styles.stack}>
      {plan.items.length > 0
        ? <ol className={styles.planList}>{plan.items.map((item) => <li key={item.id} className={styles.planItem}>
          <span className={styles.kind}>{item.kind}</span>
          <div><b>{item.title}</b><p>{item.reason}</p></div>
          <Link className="button" href={hrefOf(item)} aria-label={`${actionLabel[item.id].replace(" →", "")}: ${item.title}`}>{actionLabel[item.id]}</Link>
        </li>)}</ol>
        : <p className={styles.note}>There is nothing to suggest yet.</p>}
      {plan.notes.map((note) => <p key={note} className={styles.note}>{note}</p>)}
      <p className={styles.fine}>Worked out from your own answers and the exam dates you typed in, which stay in this browser. It is a suggestion, not a rule.</p>
    </div>
  </section>;
}
