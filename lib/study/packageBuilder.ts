import { conceptMeta, subjectOfConcept } from "@/lib/content/concepts";
import { slugify, studySyllabi, unitsOf } from "@/lib/content/syllabus";
import type { ConceptLevel, StudySubject } from "@/lib/content/types";
import { cleanConceptIds, maxPackageNameLength, type StudyPackage } from "./packages";

// The logic behind the package builder: which topics a student can pick from, how to search and filter them, and how a
// saved package gets its id. Pure (no React or browser code) so it is unit-tested in tests/study-package-builder.test.ts.

export const maxGoalLength = 160;

/** How far a topic goes. The topics are written once each and are not tied to a board. */
export const levelNames: Record<ConceptLevel, string> = { igcse: "IGCSE depth", as: "AS depth", a2: "A2 depth" };
export const levelHints: Record<ConceptLevel, string> = {
  igcse: "Ages 14 to 16: the ideas and calculations a first course builds on.",
  as: "Ages 16 to 17: the first year of advanced study.",
  a2: "Ages 17 to 18 and first-year university: the second year of advanced study.",
};
export const conceptLevels: readonly ConceptLevel[] = ["igcse", "as", "a2"];

export type BuilderConcept = {
  id: string;
  title: string;
  level: ConceptLevel;
  /** The teaching unit this topic sits in (from the syllabus trees), e.g. "Stoichiometry". */
  unit: string;
  /** Real number of practice questions behind the topic. */
  questions: number;
  /** Position in the subject's teaching order. */
  order: number;
};

// Units come from the published syllabus trees, so a unit name means something a student can look up. Cambridge's trees are
// the main source (they cover nearly every topic); another board's tree is used only when no Cambridge tree has the topic.
const unitSources: Record<ConceptLevel, readonly [string, string][]> = {
  igcse: [["cambridge", "igcse"], ["cambridge", "olevel"], ["pearson", "igcse"], ["pearson", "gcse"]],
  as: [["cambridge", "as"], ["cambridge", "a"], ["pearson", "ias"], ["pearson", "ial"]],
  a2: [["cambridge", "a"], ["pearson", "ial"]],
};

// Topics that no Cambridge tree lists, or whose only listing is a board-specific unit name.
const unitOverrides: Record<string, string> = {
  nanoparticles: "Atoms, elements and compounds",
  "a2-equilibrium-calculations": "Equilibria",
  "phy-stopping-distance": "Motion, forces and energy",
  "phy-as-viscosity-stokes": "Deformation of solids",
  "phy-as-refraction-tir": "Waves",
  "phy-a2-scattering-particle-accelerators": "Nuclear physics",
  "phy-a2-stellar-spectra-hr-diagram": "Astronomy and cosmology",
};

const tidyUnit = (title: string) => title.replace(/ \(A Level\)$/, "").replace(/^Unit \d+ \([A-Z0-9]+\):\s*/, "");

function unitMap(subject: StudySubject): Map<string, string> {
  const syllabi = studySyllabi[subject].filter((syllabus) => syllabus.status === "current");
  const byKey = new Map<string, Map<string, string>>();
  for (const syllabus of syllabi) {
    const ids = new Map<string, string>();
    for (const unit of unitsOf(syllabus)) for (const leaf of unit.leaves) for (const id of leaf.concepts) if (!ids.has(id)) ids.set(id, unit.title);
    byKey.set(`${syllabus.board}/${syllabus.level}`, ids);
  }
  const result = new Map<string, string>();
  for (const [id, meta] of Object.entries(conceptMeta)) {
    if (subjectOfConcept(id) !== subject) continue;
    if (unitOverrides[id]) { result.set(id, unitOverrides[id]); continue; }
    if (id.includes("practical")) { result.set(id, "Practical skills"); continue; }
    for (const [board, level] of unitSources[meta.level]) {
      const unit = byKey.get(`${board}/${level}`)?.get(id);
      if (unit) { result.set(id, tidyUnit(unit)); break; }
    }
    if (!result.has(id)) result.set(id, "Other topics");
  }
  return result;
}

const indexCache = new Map<StudySubject, BuilderConcept[]>();

/** Every topic of a subject, in teaching order, with its unit, depth and real question count. */
export function conceptIndex(subject: StudySubject): BuilderConcept[] {
  const cached = indexCache.get(subject);
  if (cached) return cached;
  const units = unitMap(subject);
  const list = Object.entries(conceptMeta)
    .filter(([id]) => subjectOfConcept(id) === subject)
    .map(([id, meta], order): BuilderConcept => ({ id, title: meta.title, level: meta.level, unit: units.get(id) ?? "Other topics", questions: meta.questions, order }));
  indexCache.set(subject, list);
  return list;
}

/** The unit names to offer in a filter: those of one depth, or of every depth, in the order they first appear. */
export function unitNames(subject: StudySubject, level: ConceptLevel | "all" = "all"): string[] {
  return [...new Set(conceptIndex(subject).filter((concept) => level === "all" || concept.level === level).map((concept) => concept.unit))];
}

export type ConceptFilter = { query: string; level: ConceptLevel | "all"; unit: string | "all" };

/** Topics matching a search, a depth and a unit. Every word typed must appear in the topic's title or unit. */
export function filterConcepts(list: readonly BuilderConcept[], filter: ConceptFilter): BuilderConcept[] {
  const words = filter.query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return list.filter((concept) => {
    if (filter.level !== "all" && concept.level !== filter.level) return false;
    if (filter.unit !== "all" && concept.unit !== filter.unit) return false;
    if (!words.length) return true;
    const haystack = `${concept.title} ${concept.unit}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** Groups topics under their unit, keeping the order topics first appear in. */
export function groupByUnit(list: readonly BuilderConcept[]): { unit: string; concepts: BuilderConcept[] }[] {
  const groups = new Map<string, BuilderConcept[]>();
  for (const concept of list) groups.set(concept.unit, [...(groups.get(concept.unit) ?? []), concept]);
  return [...groups].map(([unit, concepts]) => ({ unit, concepts }));
}

/** Puts picked topics in the subject's teaching order and drops anything that is not a topic of that subject. */
export function orderPicks(subject: StudySubject, ids: readonly string[]): string[] {
  const picked = new Set(cleanConceptIds(ids, subject));
  return conceptIndex(subject).filter((concept) => picked.has(concept.id)).map((concept) => concept.id);
}

const suffixLength = 5;
// A package id is at most 60 characters in all: the slug, a hyphen and the suffix.
const packageSlugLimit = 60 - 1 - suffixLength;
/** A short random tail for a package id. `random` is injectable so a test can fix it. */
function suffix(random: () => number) {
  return Math.floor(random() * 36 ** suffixLength).toString(36).padStart(suffixLength, "0");
}

/**
 * A package id: the slug of its name plus a short random suffix, e.g. "my-physics-package-k3f9a". Matches packageSlugPattern
 * and never repeats an id in `taken`. It needs no browser crypto, so it also runs in unit tests.
 */
export function makePackageId(name: string, taken: Iterable<string> = [], random: () => number = Math.random): string {
  const base = slugify(name).slice(0, packageSlugLimit).replace(/-+$/, "") || "package";
  const used = new Set(taken);
  for (let attempt = 0; attempt < 50; attempt++) {
    const id = `${base}-${suffix(random)}`;
    if (!used.has(id)) return id;
  }
  // Practically unreachable; a longer tail settles it.
  return `${base}-${suffix(random)}${suffix(random)}`.slice(0, 60);
}

export type PackageDraft = { subject: StudySubject; name: string; goal: string; conceptIds: readonly string[] };

/** The first reason a draft cannot be saved, in plain words, or null when it can. */
export function draftProblem(draft: PackageDraft): string | null {
  if (!orderPicks(draft.subject, draft.conceptIds).length) return "Pick at least one topic.";
  const name = draft.name.replace(/\s+/g, " ").trim();
  if (!name) return "Give the package a name.";
  if (name.length > maxPackageNameLength) return `Keep the name to ${maxPackageNameLength} characters or fewer.`;
  if (draft.goal.trim().length > maxGoalLength) return `Keep the goal to ${maxGoalLength} characters or fewer.`;
  return null;
}

/** The package a student's builder choices become. `taken` are the ids already in use, so the new id is unique. */
export function newCustomPackage(draft: PackageDraft, taken: Iterable<string> = [], now: Date = new Date(), random: () => number = Math.random): StudyPackage {
  const name = draft.name.replace(/\s+/g, " ").trim();
  const goal = draft.goal.replace(/\s+/g, " ").trim();
  const pack: StudyPackage = {
    id: makePackageId(name, taken, random),
    name,
    subject: draft.subject,
    conceptIds: orderPicks(draft.subject, draft.conceptIds),
    custom: true,
    createdAt: now.toISOString(),
    ...(goal ? { goal } : {}),
  };
  return pack;
}
