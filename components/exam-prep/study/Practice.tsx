"use client";

import { useMemo, useState } from "react";
import { recordAnswer, type Progress } from "@/lib/content/progress";
import type { Concept, Question } from "@/lib/content/types";
import base from "../examPrep.module.css";
import styles from "./study.module.css";
import { QuestionCard, type Outcome } from "./QuestionCard";
import type { Tier } from "./tier";

type Filter = "all" | "todo" | "mcq" | "numeric" | "short";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "todo", label: "Not solved yet" }, { id: "mcq", label: "Multiple choice" }, { id: "numeric", label: "Calculations" }, { id: "short", label: "Written" },
];

export type Item = { concept: Concept; question: Question };

/** Every question a set of concepts holds, in teaching order, hiding Supplement-only questions when the student chose Core. */
export function questionsOf(concepts: Concept[], tier: Tier, tiered: boolean): Item[] {
  return concepts.flatMap((concept) => concept.questions.filter((question) => !tiered || tier === "supplement" || question.tier !== "supplement").map((question) => ({ concept, question })));
}

export function Practice({ items, progress, userId, showConcept }: { items: Item[]; progress: Progress; userId: string | null; showConcept: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const solved = (item: Item) => progress.concepts[item.concept.id]?.solved.includes(item.question.id) ?? false;
  // Solved questions stay in the list until the student changes the filter, so a card never vanishes mid-answer.
  const [frozen, setFrozen] = useState<Set<string>>(() => new Set(items.filter(solved).map((item) => item.question.id)));
  const visible = useMemo(() => items.filter((item) => filter === "all" || (filter === "todo" ? !frozen.has(item.question.id) : item.question.type === filter)), [items, filter, frozen]);
  const done = items.filter(solved).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  const record = (item: Item, outcome: Outcome) => recordAnswer(userId, item.concept.id, item.question.id, outcome.fullyCorrect);
  return <div className={styles.practice}>
    <div className={base.meterBox}>
      <div className={base.meterTop}><strong>{done} of {items.length} questions solved</strong><span>{percent}%</span></div>
      <div className={base.meter} role="progressbar" aria-label="Questions solved" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span data-level={percent >= 70 ? "high" : percent >= 35 ? "mid" : "low"} style={{ width: `${percent}%` }} /></div>
    </div>
    <div className={styles.filters} role="group" aria-label="Question types">
      {filters.map((item) => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => { setFilter(item.id); setFrozen(new Set(items.filter(solved).map((entry) => entry.question.id))); }}>{item.label}</button>)}
    </div>
    {visible.length === 0 && <p className={styles.empty}>{filter === "todo" ? "You have solved every question here. Switch to “All” to try any of them again." : "No questions of this type in this subtopic."}</p>}
    {visible.map((item, index) => <QuestionCard key={item.question.id} question={item.question} number={index + 1} context={showConcept ? item.concept.title : undefined} onDone={(outcome) => record(item, outcome)} />)}
  </div>;
}
