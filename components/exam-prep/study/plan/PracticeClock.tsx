"use client";
import { useProgress } from "@/lib/content/progress";
import type { StudyContext } from "@/lib/study/context";
import { usePracticeDates } from "./usePracticeDates";

/**
 * Renders nothing. Mount it once anywhere inside the study area (for example in the study shell next to StudyCourse and
 * StudyTopic) so that every answer is dated the moment it is given. Without it dates are only noticed when a plan screen is
 * open, which can make old practice look newer than it was.
 */
export function PracticeClock({ ctx }: { ctx: Pick<StudyContext, "userId"> }) {
  usePracticeDates(ctx.userId, useProgress(ctx.userId));
  return null;
}
