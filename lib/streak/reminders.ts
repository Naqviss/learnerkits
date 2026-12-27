import { Capacitor } from "@capacitor/core";
import { localDay } from "@/lib/app/progress";
import { getLocalizedSubjectName } from "@/lib/i18n/content";
import type { SubjectSlug } from "@/lib/subjects/catalog";
import { doneToday, streakOf } from "./engine";
import { subjectStreak, type StreakState } from "./store";

// Local notifications only: nothing is sent to a server. The next 14 days are booked each time the
// app opens and after every lesson, so a day that is already done is not nagged about.
const DAYS = 14, BASE_ID = 7200;

export const jokes: Record<SubjectSlug, [string, string][]> = {
  space: [["Houston, we have a problem", "Your space streak is drifting without a tether."], ["Pluto was demoted too", "Don't let your streak be next."], ["The Moon is waiting", "It has nothing but time. You have until midnight."]],
  physics: [["Newton's first law of streaks", "A learner at rest stays at rest. Unless notified."], ["Your streak has potential energy", "Please convert it before it hits the floor."], ["Resistance is futile", "Also measured in ohms. Come and prove it."]],
  geography: [["Are you lost?", "Your streak is somewhere near the equator of giving up."], ["The continents moved", "A few millimetres. You can move one thumb."], ["Capital offence", "Skipping today is one. So, what's the capital of Peru?"]],
  "environmental-science": [["Recycle that free minute", "Turn it into a lesson."], ["A tree is disappointed", "It photosynthesised all day. What did you do?"], ["Save energy?", "Not this much. Tap the app."]],
  biology: [["Your mitochondria are bored", "Powerhouses need something to power."], ["Cells are dividing", "Your attention should not be."], ["The frog has been waiting", "It is getting jumpy."]],
  chemistry: [["We're not reacting well", "Your streak needs a catalyst. That's you."], ["All the good jokes argon", "Your streak will be too, if you skip."], ["Stay positive like a proton", "Ten questions. You've got this."]],
  mathematics: [["x is missing you", "Please solve for your whereabouts."], ["Do the maths", "1 lesson > 0 lessons. Proof left to the reader."], ["Parallel lines never meet", "Don't be like that with your streak."]],
};

export const remindersSupported = () => Capacitor.isNativePlatform();
const plugin = async () => (await import("@capacitor/local-notifications")).LocalNotifications;

/** Asks Android for permission (Android 13+). Returns false if the person says no. */
export async function allowReminders() {
  if (!remindersSupported()) return false;
  const notes = await plugin();
  let { display } = await notes.checkPermissions();
  if (display === "prompt" || display === "prompt-with-rationale") ({ display } = await notes.requestPermissions());
  return display === "granted";
}

/** Pure: what to show on each of the coming days. */
export function reminderPlan(state: StreakState, now: Date) {
  const { reminder, chosen } = state, plan: { id: number; at: Date; title: string; body: string }[] = [];
  if (!reminder.on || !chosen.length) return plan;
  const today = localDay(now.getTime());
  for (let i = 0; i <= DAYS && plan.length < DAYS; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, reminder.hour, reminder.minute);
    if (at.getTime() <= now.getTime() + 60_000) continue;
    const waiting = i === 0 ? chosen.filter((s) => !doneToday(subjectStreak(state, s), today)) : chosen;
    if (!waiting.length) continue;
    const subject = waiting[(today + i) % waiting.length];
    const [title, joke] = jokes[subject][(today + i) % jokes[subject].length];
    const streak = i < 2 ? streakOf(subjectStreak(state, subject), today) : 0;
    plan.push({ id: BASE_ID + plan.length, at, title, body: `${joke} ${streak ? `${streak}-day ` : ""}${getLocalizedSubjectName("en", subject)} streak.` });
  }
  return plan;
}

export async function scheduleReminders(state: StreakState, now = new Date()) {
  if (!remindersSupported()) return;
  const notes = await plugin();
  await notes.cancel({ notifications: Array.from({ length: DAYS }, (_, i) => ({ id: BASE_ID + i })) });
  const plan = reminderPlan(state, now);
  if (!plan.length || (await notes.checkPermissions()).display !== "granted") return;
  await notes.schedule({ notifications: plan.map(({ at, ...n }) => ({ ...n, smallIcon: "ic_molecule", schedule: { at, allowWhileIdle: true } })) });
}
