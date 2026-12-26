"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useProgress } from "@/lib/content/progress";
import { studyHref } from "@/lib/exam-prep/study";
import { levelLabel, packageLeaves, packageProgress } from "@/lib/study/packageStudy";
import { packageSyllabus, type StudyPackage } from "@/lib/study/packages";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { TopicBody } from "../StudyTopic";
import study from "../study.module.css";
import { PackageTrail } from "./PackageTrail";
import { lastTopicStore } from "./lastTopic";
import styles from "./package.module.css";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One topic of a no-board package: its lesson, practice and topic check, with the package's topics beside it and previous and next buttons. */
export function PackageTopicPage({ pack, slug, userId }: { pack: StudyPackage; slug: string; userId: string | null }) {
  const progress = useProgress(userId);
  const [last, setLast] = useStudyStore(userId, lastTopicStore.name, lastTopicStore.initial);
  const leaves = useMemo(() => packageLeaves(pack), [pack]);
  const syllabus = useMemo(() => packageSyllabus(pack), [pack]);
  const { topics } = useMemo(() => packageProgress(progress, leaves), [progress, leaves]);
  const index = topics.findIndex((topic) => topic.slug === slug);
  const topic = topics[index];

  // Remember this topic so the package home can offer to continue from here.
  useEffect(() => {
    if (!topic || last[pack.id] === topic.slug) return;
    setLast((current) => (current[pack.id] === topic.slug ? current : { ...current, [pack.id]: topic.slug }));
  }, [last, pack.id, topic, setLast]);

  if (!topic) return null;
  const previous = topics[index - 1], next = topics[index + 1];
  const home = studyHref({ package: pack.id });
  const hrefOf = (target: { slug: string }) => studyHref({ package: pack.id, topic: target.slug });
  return <>
    <PackageTrail items={[{ name: "Exam prep", href: studyHref() }, { name: pack.name, href: home }, { name: topic.title }]} />
    <header className={base.hero}>
      <span className="eyebrow">{pack.name} · topic {topic.position} of {topics.length}</span>
      <h2>{topic.title}</h2>
      <p>{levelLabel(topic.level)} · {plural(topic.total, "practice question")}</p>
    </header>
    <div className={base.lessonGrid}>
      <aside className={base.side}>
        <nav aria-label={`Topics in ${pack.name}`}>
          <h3>{pack.name}</h3>
          <div className={base.chapterNav}>{topics.map((item) => <Link key={item.slug} href={hrefOf(item)} aria-current={item.slug === slug ? "page" : undefined}>
            <span aria-hidden="true">{item.done ? "✓" : item.position}</span><span>{item.title}</span>{item.done && <span className={styles.srOnly}>, finished</span>}
          </Link>)}</div>
        </nav>
        <p className={study.mastery}>{topic.mastery.label}{topic.mastery.percent !== null ? ` · recent accuracy ${topic.mastery.percent}%` : ""}</p>
        <Link className={base.backLink} href={home}>← Package home</Link>
      </aside>
      <div className={base.main}>
        <TopicBody key={`${pack.id}:${topic.slug}`} courseLabel={`${pack.name} (no-board package)`} syllabus={syllabus} leaf={topic.leaf} userId={userId} />
        <nav className={styles.pager} aria-label="Previous and next topic in this package">
          {previous ? <Link className="button" href={hrefOf(previous)}>← {previous.title}</Link> : <span />}
          {next ? <Link className="button primary" href={hrefOf(next)}>{next.title} →</Link> : <Link className="button primary" href={home}>Back to package home →</Link>}
        </nav>
      </div>
    </div>
  </>;
}
