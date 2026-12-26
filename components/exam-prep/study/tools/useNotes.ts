"use client";
import { useCallback, useMemo } from "react";
import { useStudyStore } from "@/lib/study/store";
import { addEntry, applyPatches, emptyNotes, newEntryId, normaliseNotes, removeEntry, type EntryPatch, type NoteEntry, type NotesRecord } from "@/lib/study/notes";

export type NewEntry = Pick<NoteEntry, "conceptId" | "syllabusId" | "leafSlug" | "kind" | "colour" | "quote" | "anchor" | "text">;

/**
 * This student's notes and highlights, from the study store (one record per student, each entry tied to a concept).
 * Moving them to the database later means changing lib/study/store.ts only.
 */
export function useNotes(userId: string | null | undefined) {
  const [raw, setRaw] = useStudyStore<NotesRecord>(userId, "notes", emptyNotes);
  const record = useMemo(() => normaliseNotes(raw), [raw]);
  const change = useCallback((fn: (current: NotesRecord) => NotesRecord) => setRaw((previous) => {
    const base = normaliseNotes(previous), next = fn(base);
    return next === base ? previous : next;
  }), [setRaw]);
  const add = useCallback((entry: NewEntry): string => {
    const now = Date.now(), id = newEntryId(now, Math.random());
    change((current) => addEntry(current, { ...entry, id, moved: false, createdAt: now, updatedAt: now }));
    return id;
  }, [change]);
  const edit = useCallback((id: string, patch: EntryPatch) => change((current) => applyPatches(current, [{ id, patch, now: Date.now() }])), [change]);
  /** Lesson bookkeeping (moved flags, shifted offsets): not an edit by the student. */
  const heal = useCallback((patches: { id: string; patch: EntryPatch }[]) => { if (patches.length) change((current) => applyPatches(current, patches)); }, [change]);
  const remove = useCallback((id: string) => change((current) => removeEntry(current, id)), [change]);
  return { entries: record.entries, add, edit, heal, remove };
}
