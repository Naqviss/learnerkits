import { getAuthClient } from "@/lib/auth/client";
import { localDay } from "@/lib/app/progress";
import type { SubjectSlug } from "@/lib/subjects/catalog";

// Server side: supabase/migrations/202612270001_streak_leaderboard.sql
export type Row = { place: number; nickname: string; streak: number; xp: number; is_me: boolean };

/** A local day number as the YYYY-MM-DD the database expects. */
export const isoDay = (day = localDay()) => new Date(day * 86_400_000).toISOString().slice(0, 10);

export async function reportLesson(subject: SubjectSlug, xp: number) {
  const client = await getAuthClient();
  const { error } = await client.rpc("record_streak_lesson", { p_subject: subject, p_day: isoDay(), p_xp: xp });
  if (error) throw error;
}
export async function reportRestore(subject: SubjectSlug) {
  const client = await getAuthClient();
  const { error } = await client.rpc("restore_streak", { p_subject: subject, p_day: isoDay() });
  if (error) throw error;
}
export async function fetchLeaderboard(subject: SubjectSlug): Promise<Row[]> {
  const client = await getAuthClient();
  const { data, error } = await client.rpc("streak_leaderboard", { p_subject: subject });
  if (error) throw error;
  return (data ?? []) as Row[];
}
