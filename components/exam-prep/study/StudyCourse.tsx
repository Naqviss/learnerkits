"use client";

import Link from "next/link";
import { useState } from "react";
import { courseTitle, getBoard, getLevel, getSubject, type Course } from "@/lib/exam-prep/catalog";
import { coverage, mastery, useProgress } from "@/lib/content/progress";
import { conceptsOf, unitsOf, upcomingStudySyllabus } from "@/lib/content/syllabus";
import type { Syllabus } from "@/lib/content/types";
import { studyHref } from "@/lib/exam-prep/study";
import { useAuth } from "@/lib/auth/session";
import base from "../examPrep.module.css";
import { Notice } from "../Notices";
import { Trail } from "../Trail";
import styles from "./study.module.css";
import { isFreeLeaf } from "./access";
import { TierToggle } from "./TierToggle";

/** The whole Chemistry syllabus for one qualification: units, subtopics, progress and what to do next. */
export function StudyCourse({ course, syllabus }: { course: Course; syllabus: Syllabus }) {
  const board = getBoard(course.board)!, level = getLevel(course.board, course.level)!, subject = getSubject(course.subject)!;
  const { session } = useAuth();
  const progress = useProgress(session?.user.id ?? null);
  const [query, setQuery] = useState("");
  const units = unitsOf(syllabus);
  const leaves = units.flatMap((unit) => unit.leaves);
  const overall = coverage(progress, conceptsOf(syllabus));
  const upcoming = upcomingStudySyllabus(course.subject, course.board, course.level);
  const needle = query.trim().toLowerCase();
  const matches = (text: string) => !needle || text.toLowerCase().includes(needle);
  const next = leaves.find((leaf) => coverage(progress, leaf.concepts).percent < 100);
  const started = overall.solved > 0;
  const weak = leaves.filter((leaf) => { const label = mastery(progress, leaf.concepts).label; return label === "Needs work" || label === "Getting there"; }).slice(0, 4);
  return <>
    <Trail items={[{ name: board.name, target: { board: board.id } }, { name: level.name, target: { board: board.id, level: level.id } }, { name: subject.name }]} />
    <header className={base.hero}>
      <span className="eyebrow">Step 3 of 3 · {board.short} · {level.name}</span>
      <h2>{subject.name}{syllabus.code && <small> {syllabus.code}</small>}</h2>
      <p>{syllabus.title} · {syllabus.version} · {units.length} topics, {leaves.length} subtopics and {overall.total} practice questions. Every subtopic has a full lesson, worked examples, key terms, exam-style questions with explanations and a scored check.</p>
    </header>

    <div className={base.meterBox}>
      <div className={base.meterTop}><strong>Your progress: {overall.solved} of {overall.total} questions solved</strong><span>{overall.percent}%</span></div>
      <div className={base.meter} role="progressbar" aria-label="Questions solved in this course" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overall.percent}><span data-level={overall.percent >= 70 ? "high" : overall.percent >= 35 ? "mid" : "low"} style={{ width: `${overall.percent}%` }} /></div>
    </div>

    {next && <div className={base.strip}>
      <div><span className="eyebrow">{started ? "Continue" : "Start here"}</span><strong>{next.title}</strong><small>{next.unit.title}{isFreeLeaf(next) ? " · free sample" : ""}</small></div>
      <Link className="button primary" href={studyHref({ ...course, topic: next.slug })}>{started ? "Continue studying →" : "Start the first lesson →"}</Link>
    </div>}
    {weak.length > 0 && <div className={base.strip}>
      <div><span className="eyebrow">Revise next</span><strong>Where your recent answers were weakest</strong><small>{weak.map((leaf) => leaf.title).join(" · ")}</small></div>
      <Link className="button" href={studyHref({ ...course, topic: weak[0].slug })}>Revise {weak[0].title} →</Link>
    </div>}

    <div className={styles.courseTools}>
      <label className={styles.search}><span className={styles.srOnly}>Search subtopics</span><input type="search" placeholder={`Search subtopics, e.g. ${syllabus.subject === "physics" ? "refraction" : "titration"}`} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {syllabus.tiers && <TierToggle />}
    </div>

    {units.map((unit) => {
      const rows = unit.leaves.filter((leaf) => matches(`${leaf.title} ${leaf.ref ?? ""} ${unit.title}`));
      if (!rows.length) return null;
      const unitCoverage = coverage(progress, unit.leaves.flatMap((leaf) => leaf.concepts));
      return <section key={unit.slug} className={`${base.topicList} ${styles.unit}`} aria-labelledby={`unit-${unit.slug}`}>
        <div className={base.listHead}>
          <div><h3 id={`unit-${unit.slug}`} style={{ fontSize: "1rem", margin: 0 }}>{unit.ref ? `${unit.ref}. ` : ""}{unit.title}</h3><small>{unit.leaves.length} {unit.leaves.length === 1 ? "subtopic" : "subtopics"} · {unitCoverage.solved} of {unitCoverage.total} questions solved</small></div>
          <span className={base.badge}>{unitCoverage.percent}%</span>
        </div>
        {rows.map((leaf) => {
          const done = coverage(progress, leaf.concepts), level = mastery(progress, leaf.concepts), free = isFreeLeaf(leaf);
          return <Link key={leaf.slug} className={base.topicRow} href={studyHref({ ...course, topic: leaf.slug })}>
            <span className={base.topicNum} aria-hidden="true">{done.percent === 100 ? "✓" : leaf.ref ?? String(leaf.index + 1).padStart(2, "0")}</span>
            <span className={base.topicTitle}>{leaf.title}<small>{leaf.ref ? `${leaf.ref} · ` : ""}{leaf.concepts.length} {leaf.concepts.length === 1 ? "lesson" : "lessons"} · {done.solved} of {done.total} questions solved{level.percent !== null ? ` · recent accuracy ${level.percent}%` : ""}</small></span>
            <span className={styles.rowBadges}>
              {level.label !== "Not started" && <span className={base.badge} data-mastery={level.label}>{level.label}</span>}
              <span className={`${base.badge} ${free ? base.free : base.paid}`}>{free ? "Free" : "Premium"}</span>
            </span>
          </Link>;
        })}
      </section>;
    })}
    {needle && !units.some((unit) => unit.leaves.some((leaf) => matches(`${leaf.title} ${leaf.ref ?? ""} ${unit.title}`))) && <p className={styles.empty}>No subtopic matches “{query}”.</p>}

    {upcoming && <Notice><strong>New specification from September 2027:</strong> {upcoming.note} The {syllabus.version} topics shown here are the ones examined now. <a href={upcoming.source} target="_blank" rel="noopener noreferrer">Read the Pearson teaching overview ↗</a></Notice>}
    <Notice><strong>Curriculum source:</strong> topics follow the published {courseTitle(course)} specification ({syllabus.version}).{syllabus.note && <> {syllabus.note}</>} <a href={syllabus.source} target="_blank" rel="noopener noreferrer">View the official specification ↗</a> All lessons, questions and worked examples are original LearnerKits material. LearnerKits is independent and is not affiliated with or endorsed by {board.name}.</Notice>
  </>;
}
