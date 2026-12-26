"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth/session";
import { studyHref } from "@/lib/exam-prep/study";
import { packageLeaves } from "@/lib/study/packageStudy";
import { usePackages } from "@/lib/study/packages";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { PackageHome } from "./PackageHome";
import { PackageTopicPage } from "./PackageTopicPage";
import { PackageTrail } from "./PackageTrail";
import { lastTopicStore } from "./lastTopic";

export type PackageViewProps = {
  /** The package id from ?package=. */
  packageId: string;
  /** The topic slug from &topic=, when the student is studying one topic. */
  topic?: string;
  /** Where a student adds topics (the package builder). Shows an "Add topics" link when given. */
  addTopicsHref?: string;
  /** Called after the student deletes the package, in case the page wants to move on. */
  onDeleted?: () => void;
};

/**
 * Studying a no-board package: the package home (progress, continue, topics in order, tools, editing) or, with `topic`, one
 * topic of it. Reads the student's packages from the browser store, so it needs no data from the page.
 */
export function PackageView({ packageId, topic, addTopicsHref, onDeleted }: PackageViewProps) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [packages] = usePackages(userId);
  const [, setLast] = useStudyStore(userId, lastTopicStore.name, lastTopicStore.initial);
  const [deleted, setDeleted] = useState<string | null>(null);
  const pack = packages.find((item) => item.id === packageId);

  if (!pack) return <Gone deleted={deleted} />;
  const found = topic ? packageLeaves(pack).some((leaf) => leaf.slug === topic) : false;
  if (topic && found) return <PackageTopicPage pack={pack} slug={topic} userId={userId} />;
  return <PackageHome pack={pack} userId={userId} topicMissing={Boolean(topic)} addTopicsHref={addTopicsHref}
    onDelete={() => {
      setDeleted(pack.name);
      setLast((current) => { const rest = { ...current }; delete rest[pack.id]; return rest; });
      onDeleted?.();
    }} />;
}

/** Shown when the package is not in this student's saved packages, or has just been deleted. */
function Gone({ deleted }: { deleted: string | null }) {
  return <>
    <PackageTrail items={[{ name: "Exam prep", href: studyHref() }, { name: deleted ? "Package deleted" : "Package not found" }]} />
    <header className={base.hero}>
      <span className="eyebrow">{deleted ? "Deleted" : "Package not found"}</span>
      <h2>{deleted ? `“${deleted}” has been deleted` : "We could not find that package"}</h2>
      <p role="status">{deleted
        ? "The package is gone. The answers you saved on its topics are kept."
        : "It may have been deleted, or it may have been made on another device or in another account. Your packages are listed on the Exam Prep page."}</p>
      <div className={base.actions}><Link className="button primary" href={studyHref()}>← Back to Exam Prep</Link></div>
    </header>
  </>;
}
