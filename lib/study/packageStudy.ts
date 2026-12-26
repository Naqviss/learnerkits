import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import { coverage, mastery, type Mastery, type Progress } from "@/lib/content/progress";
import { leavesOf, type Leaf } from "@/lib/content/syllabus";
import type { ConceptLevel, StudySubject } from "@/lib/content/types";
import { studyHref, type StudyView } from "@/lib/exam-prep/study";
import type { Feature } from "./access";
import { cleanConceptIds, maxPackageNameLength, packageSyllabus, type StudyPackage } from "./packages";

// The logic behind studying a no-board package: its topics with progress, where to continue, how a student
// edits it, and the study tools it includes. No React, no DOM: the screens in
// components/exam-prep/study/package/ call these, and tests/package-study.test.ts tests them.

// ---------- Topics ----------

/** The subject a package is about. A package made before Physics existed has no subject worth trusting, so it is Chemistry. */
export function packageSubject(pack: { subject: string }): StudySubject {
  return pack.subject === "physics" ? "physics" : "chemistry";
}

/**
 * The topics of a package in the student's order, as the leaves of packageSyllabus(pack). Two different concepts can share a
 * title (for example an IGCSE and an AS lesson on the same idea), which gives them the same slug, so repeats get a -2, -3
 * suffix. The first one keeps the plain slug, so addresses built from the title still work.
 */
export function packageLeaves(pack: StudyPackage): Leaf[] {
  // A package with no usable concept has a syllabus whose one node has no children, and unitsOf() would then treat that
  // node as a topic of its own. It has no concepts, so it is not a topic.
  return uniqueSlugs(leavesOf(packageSyllabus(pack)).filter((leaf) => leaf.concepts.length > 0));
}

export function uniqueSlugs(leaves: readonly Leaf[]): Leaf[] {
  const taken = new Set<string>(leaves.map((leaf) => leaf.slug));
  const seen = new Set<string>();
  return leaves.map((leaf) => {
    if (!seen.has(leaf.slug)) { seen.add(leaf.slug); return leaf; }
    let n = 2;
    while (taken.has(`${leaf.slug}-${n}`)) n++;
    const slug = `${leaf.slug}-${n}`;
    taken.add(slug); seen.add(slug);
    return { ...leaf, slug };
  });
}

/** How many saved concepts a package lists that no longer exist, are repeated or belong to the other subject, so the screen can say so. */
export const hiddenTopicCount = (pack: StudyPackage) => pack.conceptIds.length - cleanConceptIds(pack.conceptIds, packageSubject(pack)).length;

const levelLabels: Record<ConceptLevel, string> = { igcse: "IGCSE level", as: "AS level", a2: "A level (A2)" };
export const levelLabel = (level: ConceptLevel) => levelLabels[level];

// ---------- Progress ----------

export type PackageTopic = {
  leaf: Leaf;
  slug: string;
  title: string;
  /** 1-based place in the package. */
  position: number;
  level: ConceptLevel;
  solved: number;
  total: number;
  percent: number;
  /** Every question on the topic has been answered fully correctly at least once. */
  done: boolean;
  /** At least one question has been answered. */
  started: boolean;
  mastery: Mastery;
};

export type PackageProgress = {
  topics: PackageTopic[];
  solved: number;
  total: number;
  percent: number;
  topicsDone: number;
  topicsStarted: number;
  /** Recent accuracy across the whole package; its percent is null until four answers have been given. */
  mastery: Mastery;
};

/** The student's progress through a package, from the same data useProgress() returns. */
export function packageProgress(progress: Progress, leaves: readonly Leaf[]): PackageProgress {
  const topics = leaves.map((leaf, index): PackageTopic => {
    const done = coverage(progress, leaf.concepts);
    const level = mastery(progress, leaf.concepts);
    const meta = conceptMeta[leaf.concepts[0] as ConceptId];
    return {
      leaf, slug: leaf.slug, title: leaf.title, position: index + 1, level: meta?.level ?? "igcse",
      solved: done.solved, total: done.total, percent: done.percent,
      done: done.total > 0 && done.solved >= done.total, started: level.attempts > 0, mastery: level,
    };
  });
  const ids = leaves.flatMap((leaf) => leaf.concepts);
  const overall = coverage(progress, ids);
  return {
    topics, solved: overall.solved, total: overall.total, percent: overall.percent,
    topicsDone: topics.filter((topic) => topic.done).length,
    topicsStarted: topics.filter((topic) => topic.started).length,
    mastery: mastery(progress, ids),
  };
}

/**
 * Where to pick up. The topic the student opened last, if it is not finished; otherwise the first unfinished topic after it
 * (wrapping round to the start); with no last topic, the first unfinished one. Null when every topic is finished.
 */
export function nextTopic(topics: readonly PackageTopic[], lastSlug?: string | null): PackageTopic | null {
  const last = lastSlug ? topics.findIndex((topic) => topic.slug === lastSlug) : -1;
  if (last >= 0 && !topics[last].done) return topics[last];
  for (let step = 1; step <= topics.length; step++) {
    const topic = topics[(Math.max(last, -1) + step) % topics.length];
    if (topic && !topic.done) return topic;
  }
  return null;
}

/** Topics where recent answers were weakest, lowest accuracy first. Empty until there are enough answers to say. */
export function weakTopics(topics: readonly PackageTopic[], limit = 3): PackageTopic[] {
  return topics
    .filter((topic) => topic.mastery.label === "Needs work" || topic.mastery.label === "Getting there")
    .sort((a, b) => (a.mastery.percent ?? 0) - (b.mastery.percent ?? 0) || a.position - b.position)
    .slice(0, limit);
}

// ---------- Editing the topic list ----------
// Every result goes through cleanConceptIds, so a list never holds repeats or concepts that no longer exist. Pass the
// package's subject (packageSubject(pack)) to also drop concepts of the other subject.

/** Moves the topic at `from` to place `to` (both 0-based). A move outside the list changes nothing. */
export function reorderConcepts(ids: readonly string[], from: number, to: number, subject?: StudySubject): string[] {
  const list = cleanConceptIds(ids, subject);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return list;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  return list;
}

/** Moves one topic a place earlier (-1) or later (+1). The first cannot move up and the last cannot move down. */
export function moveConcept(ids: readonly string[], id: string, direction: -1 | 1, subject?: StudySubject): string[] {
  const list = cleanConceptIds(ids, subject);
  const from = list.indexOf(id);
  return from < 0 ? list : reorderConcepts(list, from, from + direction, subject);
}

/** Takes a topic out. A package keeps at least one topic (delete the package instead), so removing the last one changes nothing. */
export function removeConcept(ids: readonly string[], id: string, subject?: StudySubject): string[] {
  const list = cleanConceptIds(ids, subject);
  return list.length > 1 ? list.filter((item) => item !== id) : list;
}

export const canRemoveConcept = (ids: readonly string[], subject?: StudySubject) => cleanConceptIds(ids, subject).length > 1;

// ---------- Name and goal ----------

/** The longest a package name can be (the same limit lib/study/packages.ts saves with). */
export const packageNameMax = maxPackageNameLength;
export const packageGoalMax = 140;
export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

const tidy = (input: string) => input.replace(/\s+/g, " ").trim();

/** A package name is 1 to 60 characters once the spaces at both ends are removed (and runs of spaces are made single, as packages are saved). */
export function validatePackageName(input: string): Checked<string> {
  const value = tidy(input);
  if (!value) return { ok: false, error: "Give your package a name." };
  if (value.length > packageNameMax) return { ok: false, error: `Use ${packageNameMax} characters or fewer (it is ${value.length} now).` };
  return { ok: true, value };
}

/** A goal is optional: empty clears it. At most 140 characters, trimmed. */
export function validatePackageGoal(input: string): Checked<string | undefined> {
  const value = tidy(input);
  if (value.length > packageGoalMax) return { ok: false, error: `Use ${packageGoalMax} characters or fewer (it is ${value.length} now).` };
  return { ok: true, value: value || undefined };
}

// ---------- The package after an edit (save it with savePackage from lib/study/packages.ts) ----------

export type DetailsResult = { ok: true; pack: StudyPackage } | { ok: false; errors: { name?: string; goal?: string } };

/** The package with a new name and goal, or what is wrong with them. An empty goal removes the goal. */
export function withDetails(pack: StudyPackage, input: { name: string; goal: string }): DetailsResult {
  const name = validatePackageName(input.name), goal = validatePackageGoal(input.goal);
  if (!name.ok || !goal.ok) return { ok: false, errors: { name: name.ok ? undefined : name.error, goal: goal.ok ? undefined : goal.error } };
  const next: StudyPackage = { ...pack, name: name.value };
  if (goal.value === undefined) delete next.goal; else next.goal = goal.value;
  return { ok: true, pack: next };
}

/** The package with a new list of topics, cleaned for its subject. A list with no valid topic leaves the package as it was. */
export function withTopics(pack: StudyPackage, conceptIds: readonly string[]): StudyPackage {
  const cleaned = cleanConceptIds(conceptIds, packageSubject(pack));
  return cleaned.length ? { ...pack, conceptIds: cleaned } : pack;
}

// ---------- Study tools ----------

export type PackageTool = {
  id: string;
  label: string;
  /** What it is for, in a sentence. */
  blurb: string;
  /** The access feature that lets a package student use it (lib/study/access.ts featuresByMode.package). */
  feature: Feature;
  view: StudyView;
  tab?: string;
};

/**
 * The whole-course tools a package student has, as links into the study views. Lessons, practice and topic checks are inside each
 * topic, so they are not listed. To move a tool to a different view or tab, change it here.
 */
export const packageTools: readonly PackageTool[] = [
  { id: "notes", label: "Notes", blurb: "Write each topic up in your own words.", feature: "notes", view: "notes" },
  { id: "command-words", label: "Command words", blurb: "What words like explain, describe and calculate ask for.", feature: "commandWords", view: "skills", tab: "command-words" },
  { id: "gap-finder", label: "Gap finder", blurb: "A short quiz that shows which of your topics to look at first.", feature: "gapFinder", view: "plan", tab: "gaps" },
  { id: "graph-skills", label: "Graph skills", blurb: "Practise reading, plotting and describing graphs.", feature: "graphSkills", view: "skills", tab: "graphs" },
  { id: "readiness", label: "Readiness", blurb: "An estimate from your own practice, not a predicted grade.", feature: "readiness", view: "plan", tab: "readiness" },
];

export const packageToolHref = (pack: Pick<StudyPackage, "id">, tool: PackageTool) => studyHref({ package: pack.id, view: tool.view, tab: tool.tab });
