"use client";

import Link from "next/link";
import { useProgress } from "@/lib/content/progress";
import { studyHref } from "@/lib/exam-prep/study";
import { packageLeaves, packageProgress, packageSubject } from "@/lib/study/packageStudy";
import { usePackages } from "@/lib/study/packages";
import styles from "./package.module.css";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The student's no-board packages as a compact list with progress, each linking to its package home. Shows an empty state that
 * points to the buy or library screen when there are none.
 */
export function MyPackages({ userId, buyHref }: { userId: string | null; buyHref?: string }) {
  const [packages] = usePackages(userId);
  const progress = useProgress(userId);
  return <section className={styles.mine} aria-labelledby="my-packages-title">
    <div className={styles.mineHead}><h3 id="my-packages-title">Your packages</h3><small>Topics you chose, studied without an exam board</small></div>
    {packages.length === 0
      ? <>
        <p className={styles.empty}>You have no packages yet. A package is a set of topics you choose, for studying without an exam board.</p>
        {buyHref && <Link className="button" href={buyHref}>Build or choose a package →</Link>}
      </>
      : <>
        <ul className={styles.packs}>{packages.map((pack) => {
          const result = packageProgress(progress, packageLeaves(pack));
          const subject = packageSubject(pack) === "physics" ? "Physics" : "Chemistry";
          return <li key={pack.id}>
            <Link className={styles.packRow} href={studyHref({ package: pack.id })}>
              <span className={styles.packTop}><strong>{pack.name}</strong><span>{subject} · {plural(result.topics.length, "topic")}</span></span>
              {result.total > 0
                ? <>
                  <span className={styles.thin} role="progressbar" aria-label={`Questions solved in ${pack.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.percent}><span style={{ width: `${result.percent}%` }} /></span>
                  <span className={styles.packNote}>{result.solved} of {plural(result.total, "question")} solved ({result.percent}%){result.topicsDone > 0 ? ` · ${result.topicsDone} of ${plural(result.topics.length, "topic")} finished` : ""}</span>
                </>
                : <span className={styles.packNote}>None of its saved topics can be opened any more. Open it to delete it.</span>}
            </Link>
          </li>;
        })}</ul>
        {buyHref && <p className={styles.hint} style={{ marginTop: 12 }}><Link href={buyHref} style={{ color: "var(--accent)", fontWeight: 700 }}>Build or choose another package →</Link></p>}
      </>}
  </section>;
}
