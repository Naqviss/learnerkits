"use client";

import { useState } from "react";
import { SubjectIcon } from "@/components/app/SubjectIcon";
import { librarySubjects } from "@/lib/app/library";
import type { SubjectSlug } from "@/lib/subjects/catalog";
import { chooseSubjects } from "@/lib/streak/store";
import styles from "./streak.module.css";

export function SubjectPicker({ initial = [], onDone, bare = false }: { initial?: SubjectSlug[]; onDone?: () => void; bare?: boolean }) {
  const [picked, setPicked] = useState<SubjectSlug[]>(initial);
  return <section className={bare ? styles.bare : styles.card} aria-label="Choose subjects">
    {!bare && <h2>What do you want to get better at?</h2>}
    <p className={styles.muted}>Pick one or more. Each gets its own streak.</p>
    <div className={styles.picker}>
      {librarySubjects.map((s) => <button key={s.slug} type="button" className={`${styles.pick} subject-${s.slug}`} aria-pressed={picked.includes(s.slug)}
        onClick={() => setPicked((p) => p.includes(s.slug) ? p.filter((x) => x !== s.slug) : [...p, s.slug])}>
        <SubjectIcon subject={s.slug} /><span>{s.name}</span>
      </button>)}
    </div>
    <button type="button" className={styles.primary} disabled={!picked.length} onClick={() => { chooseSubjects(picked); onDone?.(); }}>
      {picked.length ? `Start ${picked.length === 1 ? "my streak" : `${picked.length} streaks`}` : "Choose a subject"}
    </button>
  </section>;
}
