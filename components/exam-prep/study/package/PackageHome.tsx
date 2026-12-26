"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useProgress } from "@/lib/content/progress";
import { studyHref } from "@/lib/exam-prep/study";
import { canRemoveConcept, hiddenTopicCount, moveConcept, nextTopic, packageLeaves, packageProgress, packageSubject, packageToolHref, packageTools, removeConcept, weakTopics, withTopics } from "@/lib/study/packageStudy";
import { modeCan } from "@/lib/study/access";
import { savePackage, type StudyPackage } from "@/lib/study/packages";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { Notice } from "../../Notices";
import { PackageEditor } from "./PackageEditor";
import { PackageTrail } from "./PackageTrail";
import { TopicList } from "./TopicList";
import { lastTopicStore } from "./lastTopic";
import styles from "./package.module.css";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const subjectName = (pack: StudyPackage) => (packageSubject(pack) === "physics" ? "Physics" : "Chemistry");

type Props = {
  pack: StudyPackage;
  userId: string | null;
  /** Set when the address asked for a topic that is not in this package. */
  topicMissing?: boolean;
  addTopicsHref?: string;
  onDelete: () => void;
};

/** The home of one no-board package: progress, where to continue, the topics in order, the study tools and the editing controls. */
export function PackageHome({ pack, userId, topicMissing, addTopicsHref, onDelete }: Props) {
  const progress = useProgress(userId);
  const [last] = useStudyStore(userId, lastTopicStore.name, lastTopicStore.initial);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [removed, setRemoved] = useState<{ title: string; before: string[] } | null>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const leaves = useMemo(() => packageLeaves(pack), [pack]);
  const result = useMemo(() => packageProgress(progress, leaves), [progress, leaves]);
  const { topics } = result;
  const hidden = hiddenTopicCount(pack);
  const lastSlug = last[pack.id] ?? null;
  const resume = nextTopic(topics, lastSlug);
  const weak = weakTopics(topics, 4).filter((topic) => topic.slug !== resume?.slug).slice(0, 3);
  const started = result.solved > 0 || result.topicsStarted > 0;
  const tools = packageTools.filter((tool) => modeCan("package", tool.feature));
  const topicHref = (slug: string) => studyHref({ package: pack.id, topic: slug });

  useEffect(() => { if (removed) undoRef.current?.focus(); }, [removed]);

  const subject = packageSubject(pack);
  const conceptIds = leaves.flatMap((leaf) => leaf.concepts);
  const titleOf = (conceptId: string) => topics.find((topic) => topic.leaf.concepts[0] === conceptId)?.title ?? "Topic";
  /** Saves the new topic list; says so if it could not be saved. Returns whether it was. */
  const saveTopics = (ids: string[]) => {
    const result = savePackage(userId, withTopics(pack, ids));
    if (!result.ok) setMessage(result.reason);
    return result.ok;
  };
  const move = (conceptId: string, direction: -1 | 1) => {
    const next = moveConcept(conceptIds, conceptId, direction, subject);
    if (!saveTopics(next)) return;
    setMessage(`Moved ${titleOf(conceptId)} to position ${next.indexOf(conceptId) + 1} of ${next.length}.`);
    setRemoved(null);
  };
  const remove = (conceptId: string) => {
    if (!saveTopics(removeConcept(conceptIds, conceptId, subject))) return;
    setRemoved({ title: titleOf(conceptId), before: conceptIds });
    setMessage(`Removed ${titleOf(conceptId)}.`);
  };
  const undo = () => {
    if (!removed || !saveTopics(removed.before)) return;
    setMessage(`Put ${removed.title} back.`);
    setRemoved(null);
    toggleRef.current?.focus();
  };

  return <>
    <PackageTrail items={[{ name: "Exam prep", href: studyHref() }, { name: pack.name }]} />
    <header className={base.hero}>
      <span className="eyebrow">{pack.custom ? "Your package" : "Ready-made package"} · {subjectName(pack)} · no exam board</span>
      <h2>{pack.name}</h2>
      <p>{pack.goal ? <>Your goal: {pack.goal}.</> : "No goal written yet. You can add one under Edit this package."}</p>
      <p className={styles.heroFacts}>{plural(topics.length, "topic")} in your order · {plural(result.total, "practice question")}</p>
    </header>

    {topicMissing && <div className={styles.banner} role="status"><span aria-hidden="true">ⓘ</span><p>That topic is not in this package, so here is the package home. Pick a topic below.</p></div>}
    {hidden > 0 && <div style={{ marginBottom: 14 }}><Notice warn>{plural(hidden, "saved topic")} in this package {hidden === 1 ? "is" : "are"} no longer available, so {hidden === 1 ? "it is" : "they are"} not shown. Saving a change to the topic list drops {hidden === 1 ? "it" : "them"} for good.</Notice></div>}

    {topics.length === 0
      ? <div className={styles.banner} role="status"><p><strong>None of the topics saved in this package can be opened any more.</strong> You can delete the package below and build a new one.</p></div>
      : <>
        <div className={base.meterBox}>
          <div className={base.meterTop}><strong>Your progress: {result.solved} of {result.total} questions solved</strong><span>{result.percent}%</span></div>
          <div className={base.meter} role="progressbar" aria-label="Questions solved in this package" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.percent}><span data-level={result.percent >= 70 ? "high" : result.percent >= 35 ? "mid" : "low"} style={{ width: `${result.percent}%` }} /></div>
          <p className={styles.meterNote}>{result.topicsDone} of {plural(topics.length, "topic")} finished · {result.mastery.percent !== null ? `recent accuracy ${result.mastery.percent}%` : "recent accuracy shows after four answers"}</p>
        </div>

        {resume
          ? <div className={base.strip}>
            <div>
              <span className="eyebrow">{resume.slug === lastSlug ? "Continue where you left off" : started ? "Up next" : "Start here"}</span>
              <strong>{resume.title}</strong>
              <small>Topic {resume.position} of {topics.length} · {resume.solved} of {plural(resume.total, "question")} solved</small>
            </div>
            <Link className="button primary" href={topicHref(resume.slug)}>{started ? "Continue studying →" : "Start the first lesson →"}</Link>
          </div>
          : <div className={base.strip}><div><span className="eyebrow">Package finished</span><strong>You have solved every question in this package.</strong><small>Open any topic to go over it again.</small></div></div>}
        {weak.length > 0 && <div className={base.strip}>
          <div><span className="eyebrow">Revise next</span><strong>Where your recent answers were weakest</strong><small>{weak.map((topic) => topic.title).join(" · ")}</small></div>
          <Link className="button" href={topicHref(weak[0].slug)}>Revise {weak[0].title} →</Link>
        </div>}
      </>}

    <div className={styles.layout}>
      <div className={styles.mainCol}>
        {topics.length > 0 && <section className={styles.box} aria-labelledby="pkg-topics-title">
          <div className={styles.listHead}>
            <div>
              <h3 id="pkg-topics-title">Your topics, in your order</h3>
              <small>{editing ? "Use the arrow buttons to change the order, or Remove to take a topic out. Your saved answers are kept." : "Open a topic for its lesson, practice questions and topic check."}</small>
            </div>
            <button ref={toggleRef} type="button" className={styles.mini} aria-pressed={editing} onClick={() => { setEditing((value) => !value); setRemoved(null); setMessage(""); }}>{editing ? "Done" : "Reorder or remove"}</button>
          </div>
          <TopicList packageId={pack.id} topics={topics} editing={editing} currentSlug={lastSlug} canRemove={canRemoveConcept(conceptIds, subject)} onMove={move} onRemove={remove} />
        </section>}
        {editing && topics.length === 1 && <p className={styles.hint}>A package keeps at least one topic. To get rid of the last one, delete the package.</p>}
        {removed && <div className={styles.undo}><span>Removed “{removed.title}”.</span><button ref={undoRef} type="button" className={styles.mini} onClick={undo}>Undo</button></div>}
        <p className={styles.srOnly} role="status" aria-live="polite">{message}</p>
        <section className={`${styles.panel} ${styles.about}`} aria-labelledby="pkg-about-title">
          <h3 id="pkg-about-title">What is in a package</h3>
          <p>A package is a set of topics you chose, studied without an exam board. That is the whole idea, so a few things that belong to a board are not here.</p>
          <h4>In your package</h4>
          <ul className={styles.facts} data-kind="yes">
            <li><span aria-hidden="true">✓</span><span>A lesson, worked examples and key terms for each topic.</span></li>
            <li><span aria-hidden="true">✓</span><span>Practice questions with hints and full explanations, and a scored topic check.</span></li>
            <li><span aria-hidden="true">✓</span><span>Notes, command words, a gap finder, graph skills and a readiness estimate.</span></li>
          </ul>
          <h4>Not in a package</h4>
          <ul className={styles.facts} data-kind="no">
            <li><span aria-hidden="true">–</span><span>Board paper practice, a board checklist or board exam dates. Those need a board.</span></li>
          </ul>
          <p style={{ margin: 0 }}>Sitting an exam? <Link href={studyHref({ board: "all" })} style={{ color: "var(--accent)", fontWeight: 700 }}>Choose your exam board</Link> to study its syllabus. LearnerKits topics are original lessons, not a specification from any exam board.</p>
        </section>
      </div>

      <div className={styles.sideCol}>
        {tools.length > 0 && <nav className={styles.panel} aria-labelledby="pkg-tools-title">
          <h3 id="pkg-tools-title">Study tools</h3>
          <p>Lessons, practice questions and topic checks are inside each topic. These tools work across your package.</p>
          <ul className={styles.tools}>{tools.map((tool) => <li key={tool.id}><Link href={packageToolHref(pack, tool)}><strong>{tool.label}</strong><small>{tool.blurb}</small></Link></li>)}</ul>
        </nav>}

        <PackageEditor key={`${pack.id}`} pack={pack} userId={userId} addTopicsHref={addTopicsHref} onDelete={onDelete} />

      </div>
    </div>
  </>;
}
