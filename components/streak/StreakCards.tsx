"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppIcon } from "@/components/app/AppIcon";
import { AppSheet } from "@/components/app/AppSheet";
import { localDay } from "@/lib/app/progress";
import { getLocalizedSubjectName } from "@/lib/i18n/content";
import { moodOf, overallMood, streakOf, type Mood } from "@/lib/streak/engine";
import { subjectStreak, useStreaks } from "@/lib/streak/store";
import { Emoji } from "./Emoji";
import { Mascot, type MascotMood } from "./Mascot";
import { SubjectPicker } from "./SubjectPicker";
import styles from "./streak.module.css";

/** The current local day, refreshed when the app comes back after midnight. */
export function useToday() {
  const [today, setToday] = useState(() => localDay());
  useEffect(() => {
    const read = () => setToday(localDay());
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, []);
  return today;
}

export const faces: Record<Mood, { face: MascotMood; title: string; line: string; short: string }> = {
  new: { face: "hello", title: "Hi, I'm Sparky!", line: "Do one tiny lesson and I'll light up.", short: "Not started" },
  waiting: { face: "waiting", title: "I'm waiting…", line: "Tap, tap, tap. Ten questions, go!", short: "Waiting for you" },
  done: { face: "cool", title: "Nailed it!", line: "I'm fed and happy. You absolute legend.", short: "Done today" },
  missed: { face: "crying", title: "You missed me!", line: "My flame went out. Light me again before I write a sad song.", short: "Streak missed" },
};

/** Home header: Sparky shows how the streaks are doing. Tapping it opens them. */
export function StreakButton({ locale }: { locale: string }) {
  const state = useStreaks(), today = useToday();
  const [open, setOpen] = useState(false);
  const subjects = (state?.chosen ?? []).map((subject) => {
    const s = subjectStreak(state!, subject);
    return { subject, mood: moodOf(s, today), count: streakOf(s, today) };
  });
  const mood = overallMood(subjects.map((x) => x.mood)), now = faces[mood], best = Math.max(0, ...subjects.map((x) => x.count));
  return <>
    <button type="button" className={`${styles.faceButton} ${styles[mood]}`} disabled={!state} onClick={() => setOpen(true)}
      aria-label={subjects.length ? `Streaks: ${best} days, ${now.short}` : "Start a streak"}>
      <Mascot mood={now.face} size={40} className={styles.face} />
      <span className={styles.badge} aria-hidden="true"><Emoji name={mood === "done" || mood === "waiting" ? "flame" : "coldflame"} size={14} />{best > 0 && best}</span>
    </button>
    <AppSheet open={open} title={subjects.length ? "Your streaks" : "Start a streak"} onClose={() => setOpen(false)}>
      {!subjects.length
        ? <SubjectPicker bare onDone={() => setOpen(false)} />
        : <div className={styles.bare}>
            <div className={styles.moodHero}>
              <Mascot mood={now.face} size={112} />
              <strong>{now.title}</strong>
              <p>{now.line}</p>
            </div>
            {subjects.map(({ subject, mood: m, count }) => <Link key={subject} href={`/${locale}/streak#${subject}`} className={`${styles.row} subject-${subject}`}>
              <AppIcon name={subject} />
              <span><strong>{getLocalizedSubjectName("en", subject)}</strong><small>{faces[m].short}</small></span>
              <b><Mascot mood={faces[m].face} size={36} /><Emoji name={count ? "flame" : "coldflame"} size={20} />{count}</b>
            </Link>)}
          </div>}
    </AppSheet>
  </>;
}
