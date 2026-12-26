"use client";

import Link from "next/link";
import { useState } from "react";
import { courseTitle, getBoard, getLevel, getSubject, type Course } from "@/lib/exam-prep/catalog";
import { coverage, mastery, useProgress } from "@/lib/content/progress";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import { findLeaf, leavesOf, unitsOf, type Leaf } from "@/lib/content/syllabus";
import type { Syllabus } from "@/lib/content/types";
import { studyHref } from "@/lib/exam-prep/study";
import { useAuth } from "@/lib/auth/session";
import { useStudyAccess } from "@/lib/study/access";
import base from "../examPrep.module.css";
import { PremiumGate } from "../PremiumGate";
import { TopicTutor } from "../TopicTutor";
import { Trail } from "../Trail";
import { isFreeLeaf } from "./access";
import { StudyCourse } from "./StudyCourse";
import styles from "./study.module.css";
import { Lesson } from "./Lesson";
import { Practice, questionsOf } from "./Practice";
import { TierToggle } from "./TierToggle";
import { TopicCheck } from "./TopicCheck";
import { useTier } from "./tier";
import { useConcepts } from "./useConcepts";

type Tab = "learn" | "practice" | "check";
const tabs: { id: Tab; label: string }[] = [{ id: "learn", label: "Learn" }, { id: "practice", label: "Practise" }, { id: "check", label: "Topic check" }];

/** The lesson, practice and topic check for one subtopic. Shared by board courses and no-board packages. */
export function TopicBody({ courseLabel, syllabus, leaf, userId }: { courseLabel: string; syllabus: Syllabus; leaf: Leaf; userId: string | null }) {
  const [tab, setTab] = useState<Tab>("learn");
  const [tier] = useTier();
  const tiered = Boolean(syllabus.tiers);
  const progress = useProgress(userId);
  const state = useConcepts(leaf.concepts);
  const checkKey = `${syllabus.id}:${leaf.slug}`;
  if (state.status === "loading") return <p className={styles.loading} role="status">Loading this lesson…</p>;
  if (state.status === "error") return <p className={styles.loading} role="alert">This lesson could not be loaded. Check your connection and <button type="button" className={styles.linkButton} onClick={() => window.location.reload()}>reload the page</button>.</p>;
  const items = questionsOf(state.concepts, tier, tiered);
  // A subtopic that is Supplement only has nothing to show on Core, so say so instead of showing an empty lesson.
  const coreSections = state.concepts.reduce((sum, concept) => sum + concept.sections.filter((section) => section.tier !== "supplement").length, 0);
  if (tiered && tier === "core" && coreSections === 0 && items.length === 0) return <div className={base.strip}>
    <div><span className="eyebrow">Supplement only</span><strong>This subtopic is Supplement content.</strong><small>It is not part of the Core syllabus, so it is hidden while “Core only” is selected.</small></div>
    <TierToggle />
  </div>;
  const choose = (next: Tab) => { setTab(next); document.getElementById("topic-tabs")?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  return <>
    <div className={styles.toolbar} id="topic-tabs">
      <div className={styles.tabBar} role="tablist" aria-label="Study this subtopic">
        {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => choose(item.id)}>{item.label}{item.id === "practice" && <small>{items.length}</small>}</button>)}
      </div>
      {tiered && <TierToggle />}
    </div>
    {tab === "learn" && <>
      <Lesson concepts={state.concepts} tier={tier} tiered={tiered} />
      <div className={base.strip}><div><span className="eyebrow">Next step</span><strong>Now test yourself.</strong><small>{items.length} questions on this subtopic, with hints and full explanations.</small></div><button type="button" className="button primary" onClick={() => choose("practice")}>Start practising →</button></div>
    </>}
    {tab === "practice" && <Practice items={items} progress={progress} userId={userId} showConcept={state.concepts.length > 1} />}
    {tab === "check" && <TopicCheck items={items} checkKey={checkKey} userId={userId} previous={progress.checks[checkKey]} />}
    <TopicTutor topic={leaf.title} course={courseLabel} subject={syllabus.subject === "physics" ? "Physics" : "Chemistry"} concepts={state.concepts.map((concept) => `${concept.title}: ${concept.summary}`).join(" ")} />
  </>;
}

export function StudyTopic({ course, syllabus, slug }: { course: Course; syllabus: Syllabus; slug: string }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const progress = useProgress(userId);
  const access = useStudyAccess(course.subject);
  const leaf = findLeaf(syllabus, slug);
  if (!leaf) return <StudyCourse course={course} syllabus={syllabus} />;
  const board = getBoard(course.board)!, level = getLevel(course.board, course.level)!, subject = getSubject(course.subject)!;
  const leaves = leavesOf(syllabus), index = leaves.findIndex((item) => item.slug === slug);
  const siblings = unitsOf(syllabus).find((unit) => unit.slug === leaf.unit.slug)?.leaves ?? [];
  const previous = leaves[index - 1], next = leaves[index + 1];
  const questions = leaf.concepts.reduce((sum, id) => sum + (conceptMeta[id as ConceptId]?.questions ?? 0), 0);
  const free = isFreeLeaf(leaf);
  const body = <TopicBody key={leaf.slug} courseLabel={courseTitle(course)} syllabus={syllabus} leaf={leaf} userId={userId} />;
  return <>
    <Trail items={[{ name: board.name, target: { board: board.id } }, { name: level.name, target: { board: board.id, level: level.id } }, { name: subject.name, target: course }, { name: leaf.title }]} />
    <header className={base.hero}>
      <span className="eyebrow">{board.short} · {level.name} · {subject.name}</span>
      <h2>{leaf.title}</h2>
      <p>{leaf.ref ? `Syllabus ${leaf.ref} · ` : ""}{leaf.unit.title} · {leaf.concepts.length} {leaf.concepts.length === 1 ? "lesson" : "lessons"} · {questions} practice questions · {free ? "Free sample" : "Premium"}</p>
    </header>
    <div className={base.lessonGrid}>
      <aside className={base.side}>
        <nav aria-label={`Subtopics in ${leaf.unit.title}`}><h3>{leaf.unit.ref ? `${leaf.unit.ref}. ` : ""}{leaf.unit.title}</h3>
          <div className={base.chapterNav}>{siblings.map((item) => {
            const done = coverage(progress, item.concepts).percent === 100;
            return <Link key={item.slug} href={studyHref({ ...course, topic: item.slug })} aria-current={item.slug === slug ? "page" : undefined}><span aria-hidden="true">{done ? "✓" : item.ref ?? item.index + 1}</span><span>{item.title}</span>{!isFreeLeaf(item) && <span aria-label="Premium">✦</span>}</Link>;
          })}</div>
        </nav>
        <p className={styles.mastery}>{mastery(progress, leaf.concepts).label}</p>
        <Link className={base.backLink} href={studyHref(course)}>← All topics</Link>
      </aside>
      <div className={base.main}>
        {free || access.can("fullCourse") ? body : <PremiumGate title="This subtopic is part of Premium" description={`Unlock the full lesson with worked examples, ${questions} practice questions with hints and explanations, and the scored topic check for ${leaf.title}.`}>{body}</PremiumGate>}
        <nav className={styles.pager} aria-label="Previous and next subtopic">
          {previous ? <Link href={studyHref({ ...course, topic: previous.slug })}>← {previous.title}</Link> : <span />}
          {next ? <Link href={studyHref({ ...course, topic: next.slug })}>{next.title} →</Link> : <span />}
        </nav>
      </div>
    </div>
  </>;
}
