"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/app/AppIcon";
import { authEnabled, hasStoredAuthState } from "@/lib/auth/client";
import { showAdAtBreak } from "@/lib/ads/interstitial";
import { getLocalizedSubjectName } from "@/lib/i18n/content";
import { isSubjectSlug, type SubjectSlug } from "@/lib/subjects/catalog";
import { doneToday, moodOf, pickLesson, restorable, streakOf } from "@/lib/streak/engine";
import { reportLesson, reportRestore } from "@/lib/streak/leaderboard";
import { questionsFor, type Question } from "@/lib/streak/questions";
import { allowReminders, remindersSupported } from "@/lib/streak/reminders";
import { adFree, useAdFree } from "@/lib/ads/premium";
import { rewardedAdsSupported, showRewardedAd } from "@/lib/streak/rewardedAd";
import { readStreaks, restoreStreak, saveLesson, setReminder, subjectStreak, useStreaks } from "@/lib/streak/store";
import { Leaderboard } from "./Leaderboard";
import { Emoji } from "./Emoji";
import { Lesson } from "./Lesson";
import { faces, useToday } from "./StreakCards";
import { Mascot } from "./Mascot";
import { SubjectPicker } from "./SubjectPicker";
import styles from "./streak.module.css";

const signedIn = () => authEnabled && hasStoredAuthState();

export function StreakScreen() {
  const state = useStreaks(), today = useToday();
  const [selected, setSelected] = useState<SubjectSlug | null>(null);
  const [lesson, setLesson] = useState<Question[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const free = useAdFree(); // subscribers restore without a video
  useEffect(() => {
    const read = () => { const hash = window.location.hash.slice(1); if (isSubjectSlug(hash)) setSelected(hash); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (!state) return null;
  if (!state.chosen.length || editing) return <SubjectPicker initial={state.chosen} onDone={() => setEditing(false)} />;

  const subject = selected && state.chosen.includes(selected) ? selected : state.chosen[0];
  const s = subjectStreak(state, subject), name = getLocalizedSubjectName("en", subject);
  const streak = streakOf(s, today), done = doneToday(s, today), broken = restorable(s, today);
  const total = questionsFor(subject).length, week = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const { reminder } = state;

  function finish(missed: string[]) {
    const asked = lesson!.map((q) => q.id);
    saveLesson(subject, asked, missed, today);
    const after = subjectStreak(readStreaks(), subject);
    setNote(`Lesson complete! ${asked.length - missed.length} of ${asked.length} right first time. ${streakOf(after, today)}-day streak.`);
    if (signedIn()) void reportLesson(subject, (asked.length - missed.length) * 10 + missed.length * 2).catch(() => undefined);
  }
  async function repair() {
    setBusy(true); setNote("");
    const result = adFree() ? "rewarded" : await showRewardedAd();
    if (result === "rewarded") {
      restoreStreak(subject, today);
      setNote("Streak restored!");
      if (signedIn()) void reportRestore(subject).catch(() => undefined);
    } else setNote(result === "dismissed" ? "Watch the whole video to restore your streak." : "No video is available right now. Check your connection and try again.");
    setBusy(false);
  }
  async function toggleReminder(on: boolean) {
    if (on && !(await allowReminders())) { setNote("Notifications are blocked. Allow them in Android settings."); return; }
    setReminder({ ...reminder, on });
  }

  return <div className={`${styles.screen} subject-${subject}`}>
    <header className={styles.head}><h1>Streaks</h1><button type="button" onClick={() => setEditing(true)}>Edit subjects</button></header>
    <div className={styles.tabs} role="group" aria-label="Subject">
      {state.chosen.map((slug) => <button key={slug} type="button" className={`subject-${slug}`} aria-pressed={slug === subject} onClick={() => { setSelected(slug); setNote(""); }}>
        <AppIcon name={slug} size={18} />{getLocalizedSubjectName("en", slug).split(" & ")[0]}<Emoji name={doneToday(subjectStreak(state, slug), today) ? "flame" : "coldflame"} size={16} /><b>{streakOf(subjectStreak(state, slug), today)}</b>
      </button>)}
    </div>

    <section className={styles.card}>
      <div className={styles.flame}>
        <Mascot mood={faces[moodOf(s, today)].face} size={120} />
        <strong>{streak}</strong><span>day {name} streak</span>
      </div>
      <ul className={styles.week} aria-label="Last seven days">
        {week.map((day) => <li key={day} className={s.days.includes(day) ? styles.dayDone : undefined} aria-label={s.days.includes(day) ? "done" : "missed"}>
          {new Date(day * 86_400_000).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" })}
        </li>)}
      </ul>
      {note && <p className={styles.note} role="status">{note}</p>}
      <button type="button" className={styles.primary} onClick={() => { setNote(""); setLesson(pickLesson(questionsFor(subject), s, today)); }}>
        {done ? "Practise more" : "Start today's lesson"}
      </button>
      {broken && <div className={styles.repair}>
        <p>Your {broken.length}-day streak broke. {free ? "Restore it for free." : "Watch a short video to get it back."}</p>
        {free || rewardedAdsSupported()
          ? <button type="button" disabled={busy} onClick={repair}>{free ? "Restore streak" : busy ? "Loading video…" : "Watch video and restore"}</button>
          : <p className={styles.muted}>Restoring works in the Android app.</p>}
      </div>}
      <p className={styles.muted}>{s.right.length} of {total} questions mastered · best streak {s.best} · {s.xp} XP</p>
    </section>

    {remindersSupported() && <section className={styles.card}>
      <label className={styles.reminder}><span><strong>Daily nudge</strong><small>A silly notification when a lesson is waiting.</small></span>
        <input type="checkbox" checked={reminder.on} onChange={(e) => void toggleReminder(e.target.checked)} /></label>
      {reminder.on && <label className={styles.reminder}><span>Time</span>
        <input type="time" value={`${String(reminder.hour).padStart(2, "0")}:${String(reminder.minute).padStart(2, "0")}`}
          onChange={(e) => { const [hour, minute] = e.target.value.split(":").map(Number); if (e.target.value) setReminder({ ...reminder, hour, minute }); }} /></label>}
    </section>}

    <Leaderboard subject={subject} done={done} />
    {lesson && <Lesson title={name} subject={subject} questions={lesson} onFinish={finish} onClose={() => { setLesson(null); void showAdAtBreak(); }} />}
  </div>;
}
