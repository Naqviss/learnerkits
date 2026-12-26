"use client";

import { courseTitle, getBoard, type Course } from "@/lib/exam-prep/catalog";
import { getPapers } from "@/lib/exam-prep/papers";
import base from "../../examPrep.module.css";
import styles from "./papers.module.css";

/**
 * What is officially published about the papers for this course, taken only from the verified list in lib/exam-prep/papers.ts
 * (getPapers). Courses with no verified list say so; nothing about any board is guessed.
 */
export function OfficialPapers({ course }: { course: Course }) {
  const set = getPapers(course);
  const boardName = getBoard(course.board)?.name ?? "any exam board";
  if (!set) {
    return <section className={base.panel} aria-label="About these papers">
      <div className={base.panelTop}><h3>About these papers</h3><span className={base.badge}>Not an official paper</span></div>
      <p>The published paper structure for {courseTitle(course)} has not been added to LearnerKits yet, so no official paper lengths or mark totals are shown here. These papers are LearnerKits’ own practice, not an official paper. Their sizes and the one-minute-a-mark guide are our own choices, and nothing here is endorsed by {boardName}.</p>
    </section>;
  }
  return <section className={base.panel} aria-label="The published paper structure">
    <div className={base.panelTop}><h3>The published paper structure</h3><span className={`${base.badge} ${base.free}`}>From the specification</span></div>
    <p>This is what the board publishes for {courseTitle(course)}. Check your own exam year and entry route.</p>
    <div className={styles.official}>
      {set.papers.map((paper) => <div key={paper.n} className={styles.officialRow}>
        <b>{paper.n}: {paper.name}</b>
        <span className={styles.facts}>{paper.time} · {paper.marks}</span>
        <small>{paper.detail}</small>
      </div>)}
    </div>
    <p className={styles.fine}>The papers you build below are LearnerKits’ own practice, not official papers: their sizes (20, 40 or 60 marks) and the one-minute-a-mark guide are our choices, not the board’s, and they are not endorsed by {boardName}. <a className="textLink" href={set.source} target="_blank" rel="noopener noreferrer">Official specification ↗</a></p>
  </section>;
}
