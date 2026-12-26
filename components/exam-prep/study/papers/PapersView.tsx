"use client";

import { useCallback, useMemo, useState } from "react";
import { recordAnswer } from "@/lib/content/progress";
import type { Leaf } from "@/lib/content/syllabus";
import { courseTitle, getBoard, getLevel, getSubject } from "@/lib/exam-prep/catalog";
import type { StudyContext } from "@/lib/study/context";
import {
  addHistory, answerQuestion, assemblePaper, emptyRecord, finishSitting, goTo, paperStoreName, pastSitting, readRecord, scopeLabel, shortfallNote, startSitting, toggleFlag,
  type PaperRecord, type PaperSetup, type Sitting,
} from "@/lib/study/paperPractice";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { Trail } from "../../Trail";
import { FeatureGate } from "../FeatureGate";
import { isFreeLeaf } from "../access";
import type { Outcome } from "../QuestionCard";
import { useConcepts, loadConcept } from "../useConcepts";
import { OfficialPapers } from "./OfficialPapers";
import { PaperResult } from "./PaperResult";
import { PaperRun, type PaperItem } from "./PaperRun";
import { PaperSetupPanel } from "./PaperSetupPanel";
import styles from "./papers.module.css";

const everything = () => true;

/**
 * Paper practice (?view=papers): build a timed set of exam-style questions, sit it with a countdown, then see marks, a unit breakdown and
 * what to practise next. A subject-pass feature, so the whole screen sits inside the paperPractice gate. Mount it as the body of the
 * papers view with the study context; it draws its own breadcrumbs and heading.
 */
export function PapersView({ ctx }: { ctx: StudyContext }) {
  const board = getBoard(ctx.course.board), level = getLevel(ctx.course.board, ctx.course.level), subject = getSubject(ctx.course.subject);
  return <>
    <Trail items={[
      ...(board ? [{ name: board.name, target: { board: board.id } }] : []),
      ...(board && level ? [{ name: level.name, target: { board: board.id, level: level.id } }] : []),
      ...(subject ? [{ name: subject.name, target: ctx.course }] : []),
      { name: "Paper practice" },
    ]} />
    <header className={base.hero}>
      <span className="eyebrow">Paper practice · {courseTitle(ctx.course)}</span>
      <h2>Sit a timed paper.</h2>
      <p>Pick a style, the units and a size, work to a clock if you want one, and see exactly where the marks went. Questions are written by LearnerKits for practice; they are not past-paper questions.</p>
    </header>
    <FeatureGate ctx={ctx} feature="paperPractice" pitch="Build a timed paper from the units you choose, work through it with a countdown, a question navigator and flag-for-review, then see your marks, a breakdown by unit and a list of topics to practise next.">
      <Papers ctx={ctx} />
    </FeatureGate>
  </>;
}

function Papers({ ctx }: { ctx: StudyContext }) {
  const { syllabus, userId } = ctx;
  const [stored, setStored] = useStudyStore<PaperRecord>(userId, paperStoreName(syllabus.id), emptyRecord);
  const record = useMemo(() => readRecord(stored), [stored]);
  const [build, setBuild] = useState<{ status: "idle" | "building" } | { status: "error"; message: string }>({ status: "idle" });
  const fullCourse = ctx.can("fullCourse");
  const reachable = fullCourse ? everything : isFreeLeaf;

  const active = record.active;
  const conceptIds = useMemo(() => (active ? [...new Set(active.questions.map((question) => question.concept))] : []), [active]);
  const lessons = useConcepts(conceptIds);

  const update = useCallback((change: (sitting: Sitting) => Sitting) => {
    setStored((previous) => { const current = readRecord(previous); return current.active ? { ...current, active: change(current.active) } : current; });
  }, [setStored]);
  const finish = useCallback(() => {
    setStored((previous) => {
      const current = readRecord(previous);
      if (!current.active || current.active.finishedAt !== null) return current;
      const done = finishSitting(current.active, Date.now());
      return { active: done, history: addHistory(current.history, pastSitting(done, scopeLabel(done.setup, syllabus))) };
    });
  }, [setStored, syllabus]);
  const clear = useCallback(() => setStored((previous) => ({ ...readRecord(previous), active: null })), [setStored]);

  const start = async (setup: PaperSetup) => {
    setBuild({ status: "building" });
    try {
      const paper = await assemblePaper({ syllabus, setup, load: loadConcept, reachable });
      if (!paper.questions.length) {
        setBuild({ status: "error", message: "We could not find any questions that match those choices. Try a different style or more units." });
        return;
      }
      const sitting = startSitting(setup, paper, Date.now(), shortfallNote(setup, paper));
      setStored((previous) => ({ ...readRecord(previous), active: sitting }));
      setBuild({ status: "idle" });
      window.scrollTo?.({ top: 0 });
    } catch {
      setBuild({ status: "error", message: "The questions could not be loaded. Check your connection and try again." });
    }
  };

  const items = useMemo((): PaperItem[] | "missing" | null => {
    if (!active || lessons.status !== "ready") return null;
    const byConcept = new Map(lessons.concepts.map((concept) => [concept.id, concept]));
    const found: PaperItem[] = [];
    for (const pq of active.questions) {
      const question = byConcept.get(pq.concept)?.questions.find((item) => item.id === pq.id);
      if (!question) return "missing";
      found.push({ pq, question });
    }
    return found;
  }, [active, lessons]);

  const banner = <>
    {build.status === "error" && <div className={styles.error} role="alert"><p>{build.message}</p></div>}
    {build.status === "building" && <p className={styles.loading} role="status">Choosing your questions…</p>}
  </>;

  if (active) {
    if (lessons.status === "error") return <div className={styles.error} role="alert"><p>This paper could not be loaded. Check your connection and <button type="button" className={styles.linkButton} onClick={() => window.location.reload()}>reload the page</button>.</p></div>;
    if (items === null) return <p className={styles.loading} role="status">Loading your paper…</p>;
    if (items === "missing") return <div className={styles.error} role="alert"><p>This saved paper uses questions that have since changed, so it cannot be opened.</p><button type="button" className="button" onClick={clear}>Discard it and start again</button></div>;
    if (active.finishedAt !== null) return <div className={styles.stack}>{banner}<PaperResult ctx={ctx} sitting={active} items={items} onDone={clear} onAgain={start} /></div>;
    return <PaperRun
      sitting={active} items={items}
      onAnswer={(item, outcome: Outcome) => {
        // The normal progress record, so the gap finder and the course page see paper answers exactly like practice answers.
        recordAnswer(userId, item.pq.concept, item.pq.id, outcome.fullyCorrect);
        update((sitting) => answerQuestion(sitting, item.pq.id, outcome, Date.now()));
      }}
      onFlag={(id) => update((sitting) => toggleFlag(sitting, id))}
      onMove={(index) => update((sitting) => goTo(sitting, index))}
      onFinish={finish}
      onDiscard={clear}
    />;
  }

  return <div className={styles.stack}>
    {banner}
    <PaperSetupPanel syllabus={syllabus} reachable={reachable} history={record.history} busy={build.status === "building"} onStart={start} />
    <OfficialPapers course={ctx.course} />
  </div>;
}
