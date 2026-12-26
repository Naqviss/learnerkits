"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { studyHref } from "@/lib/exam-prep/study";
import { levelLabel, type PackageTopic } from "@/lib/study/packageStudy";
import styles from "./package.module.css";

type Props = {
  packageId: string;
  topics: PackageTopic[];
  /** Show the move and remove buttons. */
  editing: boolean;
  /** The topic the student opened last, so the list can mark it. */
  currentSlug?: string | null;
  canRemove: boolean;
  onMove: (conceptId: string, direction: -1 | 1) => void;
  onRemove: (conceptId: string) => void;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The package's topics in the student's order, each linking to its lesson, with move up, move down and remove buttons while editing. */
export function TopicList({ packageId, topics, editing, currentSlug, canRemove, onMove, onRemove }: Props) {
  // After a move the list re-renders in a new order, which can drop keyboard focus. Put it back on the button that was used.
  const refocus = useRef<{ id: string; direction: -1 | 1 } | null>(null);
  useEffect(() => {
    const pending = refocus.current;
    if (!pending) return;
    refocus.current = null;
    const same = document.getElementById(buttonId(pending.id, pending.direction)) as HTMLButtonElement | null;
    const other = document.getElementById(buttonId(pending.id, pending.direction === 1 ? -1 : 1)) as HTMLButtonElement | null;
    (same && !same.disabled ? same : other)?.focus();
  }, [topics]);

  return <ol className={styles.list} aria-label="Topics in this package, in your order">
    {topics.map((topic, index) => {
      const accuracy = topic.mastery.percent !== null ? ` · recent accuracy ${topic.mastery.percent}%` : "";
      const id = topic.leaf.concepts[0];
      return <li key={id} className={styles.row} data-current={topic.slug === currentSlug}>
        <Link className={styles.rowLink} href={studyHref({ package: packageId, topic: topic.slug })}>
          <span className={styles.num} data-done={topic.done} aria-hidden="true">{topic.done ? "✓" : topic.position}</span>
          <span className={styles.rowTitle}>
            <strong>{topic.title}</strong>
            <small>{levelLabel(topic.level)} · {topic.solved} of {plural(topic.total, "question")} solved{accuracy}{topic.slug === currentSlug ? " · opened last" : ""}</small>
          </span>
          {topic.done ? <span className={styles.badge} data-done="true">Finished</span> : topic.mastery.label !== "Not started" && <span className={styles.badge} data-mastery={topic.mastery.label}>{topic.mastery.label}</span>}
        </Link>
        {editing && <div className={styles.rowTools} role="group" aria-label={`Position ${topic.position} of ${topics.length}: ${topic.title}`}>
          <button type="button" id={buttonId(id, -1)} className={styles.mini} disabled={index === 0} aria-label={`Move ${topic.title} up`} onClick={() => { refocus.current = { id, direction: -1 }; onMove(id, -1); }}><span aria-hidden="true">↑</span></button>
          <button type="button" id={buttonId(id, 1)} className={styles.mini} disabled={index === topics.length - 1} aria-label={`Move ${topic.title} down`} onClick={() => { refocus.current = { id, direction: 1 }; onMove(id, 1); }}><span aria-hidden="true">↓</span></button>
          <button type="button" className={`${styles.mini} ${styles.danger}`} disabled={!canRemove} aria-label={`Remove ${topic.title} from this package`} onClick={() => onRemove(id)}>Remove</button>
        </div>}
      </li>;
    })}
  </ol>;
}

const buttonId = (conceptId: string, direction: -1 | 1) => `pkg-move-${direction === -1 ? "up" : "down"}-${conceptId}`;
