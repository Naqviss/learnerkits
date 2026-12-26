"use client";

import Link from "next/link";
import { studyHref, type StudyTarget } from "@/lib/exam-prep/study";
import styles from "./examPrep.module.css";

export type Crumb = { name: string; target?: StudyTarget };

/** Breadcrumbs for the signed-in study view; the last crumb is the current page. */
export function Trail({ items }: { items: Crumb[] }) {
  const all: Crumb[] = [{ name: "Exam boards", target: { board: "all" } }, ...items];
  return <nav className={styles.breadcrumbs} aria-label="Exam prep steps">
    {all.map((item, index) => index === all.length - 1
      ? <span key={item.name} aria-current="page">{item.name}</span>
      : <span key={item.name} style={{ display: "contents" }}><Link href={studyHref(item.target)}>{item.name}</Link><span aria-hidden="true">/</span></span>)}
  </nav>;
}
