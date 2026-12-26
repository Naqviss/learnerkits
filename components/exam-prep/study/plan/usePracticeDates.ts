"use client";
import { useEffect, useMemo } from "react";
import type { Progress } from "@/lib/content/progress";
import { cleanLog, observePractice, practiceDates, type PracticeLog } from "@/lib/study/practiceDates";
import type { PracticeDates } from "@/lib/study/gaps";
import { readStudy, useStudyStore, writeStudy } from "@/lib/study/store";

const name = "practice-log";

/**
 * The day each lesson was last practised, for the gap finder, the readiness estimate and the "today" plan. The practice
 * record itself has no dates, so this keeps a small log beside it (see lib/study/practiceDates.ts): whenever it sees a
 * lesson's answer count grow it dates that lesson. Practice from before the log existed has no date, and `since` says
 * when the log began. Every component that calls this also keeps the log up to date; <PracticeClock> does only that.
 */
export function usePracticeDates(userId: string | null, progress: Progress): { dates: PracticeDates; since: number | null } {
  const [saved] = useStudyStore<PracticeLog | null>(userId, name, null);
  useEffect(() => {
    const current = cleanLog(readStudy<unknown>(userId, name, null));
    const next = observePractice(current, progress, Date.now());
    if (next !== current) writeStudy(userId, name, next);
  }, [userId, progress]);
  const log = useMemo(() => cleanLog(saved), [saved]);
  const dates = useMemo(() => practiceDates(log, progress), [log, progress]);
  return { dates, since: log?.since ?? null };
}
