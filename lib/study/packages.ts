"use client";
import { conceptMeta, isConceptId, subjectOfConcept, type ConceptId } from "@/lib/content/concepts";
import type { StudySubject, Syllabus } from "@/lib/content/types";
import { isStudySubject, nodeSlug } from "@/lib/content/syllabus";
import { readStudy, useStudyStore, writeStudy } from "./store";

// A no-board package is a set of concepts from one subject (Chemistry or Physics; one concept = one topic: a lesson,
// key terms and questions) that a student picked or chose ready-made. It is studied as a small syllabus of its own.

export type StudyPackage = {
  id: string;
  name: string;
  subject: StudySubject;
  /** Concept ids from content/<subject>/manifest.json, in the order they are studied. */
  conceptIds: string[];
  /** True when the student chose the topics themselves; false for a ready-made package. */
  custom: boolean;
  /** The reader's own words, e.g. "Year 1 pharmacy"; optional. */
  goal?: string;
  createdAt: string;
};

export const packageSlugPattern = /^[a-z0-9-]{1,60}$/;
export const maxPackageNameLength = 60;

/**
 * Keeps only concepts that exist, without repeats, so an old package can never point at a missing lesson.
 * Pass the package's subject to also drop concepts that belong to the other subject.
 */
export function cleanConceptIds(ids: readonly string[], subject?: StudySubject): string[] {
  return [...new Set(ids)].filter((id) => isConceptId(id) && (!subject || subjectOfConcept(id) === subject));
}

/** The package as a small syllabus so the lesson, practice and check screens can show it like any course. */
export function packageSyllabus(pack: StudyPackage): Syllabus {
  // Packages saved before Physics was added have no subject worth trusting beyond Chemistry.
  const subject: StudySubject = isStudySubject(pack.subject) ? pack.subject : "chemistry";
  const ids = cleanConceptIds(pack.conceptIds, subject);
  return {
    id: `package-${pack.id}`,
    board: "none",
    level: "package",
    subject,
    title: pack.name,
    code: "",
    version: "Your package",
    status: "current",
    source: "",
    tree: [{
      title: pack.name,
      children: ids.map((id) => ({ title: conceptMeta[id as ConceptId].title, concepts: [id] })),
    }],
  };
}

/** The slug a package topic has in its syllabus (the same function the board syllabi use). */
export const packageTopicSlug = (conceptTitle: string) => nodeSlug({ title: conceptTitle });

const record = "packages";

/** The packages this student has in this browser. Real purchases will replace the source (see lib/study/access.ts). */
export function usePackages(userId: string | null | undefined) {
  return useStudyStore<StudyPackage[]>(userId, record, noPackages);
}
const noPackages: StudyPackage[] = [];

// Saving and removing. While purchases are off a saved package is a local study plan; when purchases open the
// only thing that changes is where these two functions write (this file and lib/study/store.ts).

/** The list with `pack` added, or replacing the package that has the same id. */
export function withPackage(list: readonly StudyPackage[], pack: StudyPackage): StudyPackage[] {
  const index = list.findIndex((existing) => existing.id === pack.id);
  return index < 0 ? [...list, pack] : list.map((existing, i) => (i === index ? pack : existing));
}

export const withoutPackage = (list: readonly StudyPackage[], id: string): StudyPackage[] => list.filter((pack) => pack.id !== id);

export type SaveResult = { ok: true; pack: StudyPackage; packages: StudyPackage[] } | { ok: false; reason: string };

/** Checks a package and returns the tidy copy that is stored, or the reason it cannot be saved. */
export function tidyPackage(pack: StudyPackage): { ok: true; pack: StudyPackage } | { ok: false; reason: string } {
  const name = pack.name.replace(/\s+/g, " ").trim();
  if (!packageSlugPattern.test(pack.id)) return { ok: false, reason: "That package has no usable id." };
  if (!isStudySubject(pack.subject)) return { ok: false, reason: "Choose Chemistry or Physics." };
  if (!name) return { ok: false, reason: "Give the package a name." };
  if (name.length > maxPackageNameLength) return { ok: false, reason: `Keep the name to ${maxPackageNameLength} characters or fewer.` };
  const conceptIds = cleanConceptIds(pack.conceptIds, pack.subject);
  if (!conceptIds.length) return { ok: false, reason: "Pick at least one topic." };
  const goal = pack.goal?.replace(/\s+/g, " ").trim();
  return { ok: true, pack: { id: pack.id, name, subject: pack.subject, conceptIds, custom: pack.custom, ...(goal ? { goal } : {}), createdAt: pack.createdAt } };
}

/** The saved list as an array, even if the stored text was damaged or is not a list. */
export const asPackageList = (stored: unknown): StudyPackage[] => (Array.isArray(stored) ? (stored as StudyPackage[]) : []);

const readList = (userId: string | null | undefined): StudyPackage[] => asPackageList(readStudy<unknown>(userId, record, noPackages));

/** Saves a package in this browser for this user (a new one is added, one with the same id is replaced). */
export function savePackage(userId: string | null | undefined, pack: StudyPackage): SaveResult {
  const tidy = tidyPackage(pack);
  if (!tidy.ok) return tidy;
  const packages = withPackage(readList(userId), tidy.pack);
  writeStudy(userId, record, packages);
  return { ok: true, pack: tidy.pack, packages };
}

/** Removes a saved package and returns what is left. Progress is kept by topic, so no practice answers are lost. */
export function removePackage(userId: string | null | undefined, id: string): StudyPackage[] {
  const packages = withoutPackage(readList(userId), id);
  writeStudy(userId, record, packages);
  return packages;
}
