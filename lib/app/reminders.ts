import { Capacitor } from "@capacitor/core";
import { dailyChallenge, localDay, type Reminder } from "./progress";

// Daily reminder on Android, as local notifications: nothing is sent to a server.
// Each of the next 14 days gets its own notification naming that day's build, and the app
// reschedules them every time it opens, so the list never runs out for an active user.

const DAYS = 14;
const BASE_ID = 7100; // ids 7100–7113 belong to the reminder

export const remindersSupported = () => Capacitor.isNativePlatform();

async function plugin() {
  return (await import("@capacitor/local-notifications")).LocalNotifications;
}

/** Asks Android for permission (Android 13+). Returns false if the person says no. */
export async function allowReminders(): Promise<boolean> {
  if (!remindersSupported()) return false;
  const notes = await plugin();
  let { display } = await notes.checkPermissions();
  if (display === "prompt" || display === "prompt-with-rationale") ({ display } = await notes.requestPermissions());
  return display === "granted";
}

/** Clears the reminder's notifications and, when it is on, books the next 14 days. */
export async function scheduleReminders(r: Reminder, now = new Date()) {
  if (!remindersSupported()) return;
  const notes = await plugin();
  await notes.cancel({ notifications: Array.from({ length: DAYS }, (_, i) => ({ id: BASE_ID + i })) });
  if (!r.on) return;
  if ((await notes.checkPermissions()).display !== "granted") return;
  const today = localDay(now.getTime());
  const notifications = [];
  for (let i = 0; i < DAYS + 1 && notifications.length < DAYS; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, r.hour, r.minute);
    if (at.getTime() <= now.getTime() + 60_000) continue; // today's time has already passed
    const challenge = dailyChallenge(today + i);
    notifications.push({
      id: BASE_ID + notifications.length,
      title: "Today's molecule challenge",
      body: `${challenge.title}, then answer the daily shape question. Keep your streak going.`,
      smallIcon: "ic_molecule",
      // allowWhileIdle lets Android deliver it while the phone is dozing; without it the alarm can slip by hours or never fire.
      schedule: { at, allowWhileIdle: true },
    });
  }
  await notes.schedule({ notifications });
}

/** Shows a notification a few seconds from now so the person can check reminders work on their phone. */
export async function sendTestReminder(): Promise<boolean> {
  if (!remindersSupported() || !(await allowReminders())) return false;
  const notes = await plugin();
  await notes.schedule({ notifications: [{
    id: BASE_ID + 50,
    title: "Molecule Kit reminder test",
    body: "This is how your daily reminder will look.",
    smallIcon: "ic_molecule",
    schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
  }] });
  return true;
}
