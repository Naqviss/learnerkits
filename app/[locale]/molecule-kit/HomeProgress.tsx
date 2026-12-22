"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { BuilderIcon, MoleculeThumbnail } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { useSavedMolecules, useSolvedChallenges } from "@/lib/app/myMolecules";
import {
  badges, bestStreak, currentStreak, dailyChallenge, saveReminder, useActivityDays, useBalanced, useCardBook, useDailyBuilds, useExamLog, usePracticeDays, useReminder,
} from "@/lib/app/progress";
import { allowReminders, remindersSupported, scheduleReminders, sendTestReminder } from "@/lib/app/reminders";
import { challengeTarget } from "@/lib/simulations/chemistry/kit";
import { decks, deckStats, MASTERED_BOX } from "@/lib/simulations/chemistry/practice";
import { moleculeReferences, type MoleculeReference } from "@/lib/seo/molecules";
import styles from "./home.module.css";

const icon = { flame: "M12 3c1 5-4 6-4 10-1-1-1.5-2-1.5-3C2 16 6 21 12 21c7 0 10-7 6-13 0 3-1 4-2 5 0-4-1-7-4-10Z", trophy: "M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-4 1h8" };
const Glyph = ({ d }: { d: string }) => <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.learnerkits.com").replace(/\/$/, "");

/** Everything the badges and goals need, read from the device. */
function useProgress(day: number, shapesAnswered: number, shapeDoneToday: boolean) {
  const days = useActivityDays(), builds = useDailyBuilds(), practice = usePracticeDays();
  const solved = useSolvedChallenges(), saved = useSavedMolecules(), book = useCardBook(), exams = useExamLog(), balanced = useBalanced();
  const symbolDeck = decks.find((d) => d.id === "symbols")!;
  const first20 = symbolDeck.cards.slice(0, 20).filter((c) => (book[c.id]?.box ?? 0) >= MASTERED_BOX).length;
  const list = badges({
    solved: solved.length, saved: saved.length, best: bestStreak(days), dailyBuilds: builds.length, shapesAnswered,
    mastered: Object.values(book).filter((s) => s.box >= MASTERED_BOX).length, symbolsMastered: first20,
    exams: exams.history, balanced: balanced.length,
  });
  const goals = [
    { label: "Shape", done: shapeDoneToday },
    { label: "Build", done: builds.includes(day) },
    { label: "Practice", done: practice.includes(day) },
  ];
  return { streak: currentStreak(days, day), best: bestStreak(days), list, goals };
}

function Ring({ value, max }: { value: number; max: number }) {
  const r = 15, c = 2 * Math.PI * r;
  return <svg className={styles.ring} viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="18" r={r} className={styles.ringTrack} />
    <circle cx="18" cy="18" r={r} className={styles.ringValue} strokeDasharray={`${(value / max) * c} ${c}`} transform="rotate(-90 18 18)" />
    <text x="18" y="22" textAnchor="middle">{value}/{max}</text>
  </svg>;
}

/** Today's goals ring, the streak, and the badges button (opens the badge list). */
export function ProgressBar({ day, shapesAnswered, shapeDoneToday }: { day: number; shapesAnswered: number; shapeDoneToday: boolean }) {
  const p = useProgress(day, shapesAnswered, shapeDoneToday);
  const [open, setOpen] = useState(false);
  const earned = p.list.filter((b) => b.earned).length, doneGoals = p.goals.filter((g) => g.done).length;
  return <>
    <div className={styles.progress} aria-label="Your progress">
      <div className={styles.today}>
        <Ring value={doneGoals} max={p.goals.length} />
        <span><b>{doneGoals === p.goals.length ? "All done today" : "Today's goals"}</b>
          <small className={styles.goals}>{p.goals.map((g) => <span key={g.label} data-done={g.done}>{g.done ? "✓" : "○"} {g.label}</span>)}</small></span>
      </div>
      <div className={styles.counters}>
        <span title="Days in a row with any practice"><b className={styles.flame}><Glyph d={icon.flame} /> {p.streak}</b><small>day streak</small></span>
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"><b className={styles.trophy}><Glyph d={icon.trophy} /> {earned}/{p.list.length}</b><small>badges</small></button>
      </div>
    </div>
    <AppSheet open={open} title="Badges" onClose={() => setOpen(false)} tall>
      <div className={styles.badgeSheet}>
        <p className={styles.muted}>Streak: {p.streak} {p.streak === 1 ? "day" : "days"} · best {p.best}. Any daily shape, daily build, challenge or practice session keeps the streak going.</p>
        <ul className={styles.badges}>{p.list.map((b) => <li key={b.id} data-earned={b.earned}>
          <span className={styles.badgeIcon} aria-hidden="true"><BuilderIcon name="trophy" /></span>
          <span><b>{b.title}</b><small>{b.detail}</small>
            {!b.earned && <span className={styles.meter}><i style={{ width: `${(b.have / b.need) * 100}%` }} /></span>}</span>
          <em>{b.earned ? "Earned" : `${b.have}/${b.need}`}</em>
        </li>)}</ul>
      </div>
    </AppSheet>
  </>;
}

/** The daily build: the same challenge for everyone today, opened in the Builder with its checklist. */
export function DailyBuild({ day, locale }: { day: number; locale: string }) {
  const builds = useDailyBuilds();
  const challenge = dailyChallenge(day), done = builds.includes(day);
  return <section className={styles.card} aria-labelledby="daily-build-title">
    <div className={styles.cardHead}><span className={styles.tag}>Daily build</span>{done && <span className={styles.done}>Done for today ✓</span>}</div>
    <div className={styles.buildRow}>
      <span className={styles.buildThumb}>{done ? <MoleculeThumbnail structure={challengeTarget(challenge)} /> : <b aria-hidden="true">?</b>}</span>
      <span><h2 id="daily-build-title">{challenge.title}</h2><p>{challenge.task}</p></span>
    </div>
    <Link className={done ? styles.secondary : styles.primary} href={`/${locale}/simulations/molecule-builder-3d/#challenge=${challenge.id}`}>{done ? "Build it again" : "Start today's build"}</Link>
  </section>;
}

type About = { about: string; state: string };
const firstSentences = (text: string, n: number) => (text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [text]).slice(0, n).join("").trim();

/** Molecule of the day: a real fact card from the reference data, with Share. */
export function MoleculeOfTheDay({ day, locale }: { day: number; locale: string }) {
  const [pick, setPick] = useState<{ m: MoleculeReference; about: About } | null>(null);
  const [more, setMore] = useState(false), [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    // The fact texts are long, so they load after the page instead of in its first bundle.
    void import("@/lib/seo/molecule-about").then(({ moleculeAbout }) => {
      const pool = moleculeReferences.filter((m) => ["gas", "liquid", "solid"].includes(moleculeAbout[m.formula]?.state ?? ""));
      // Offset by 17 so it is a different molecule from the daily shape question.
      const m = pool[(day + 17) % pool.length];
      if (live && m) setPick({ m, about: moleculeAbout[m.formula] });
    });
    return () => { live = false; };
  }, [day]);
  if (!pick) return null;
  const { m, about } = pick;
  const short = firstSentences(about.about, 2), rest = about.about.slice(short.length).trim();

  async function share() {
    const url = `${site}/en/molecules#${m.slug}`;
    const text = `Molecule of the day: ${m.name} (${m.formula}). ${firstSentences(about.about, 1)} Explore it in 3D in Molecule Kit.`;
    try {
      if (remindersSupported()) { const { Share } = await import("@capacitor/share"); await Share.share({ title: `${m.name} (${m.formula})`, text, url, dialogTitle: "Share this molecule" }); return; }
      if (navigator.share) { await navigator.share({ title: `${m.name} (${m.formula})`, text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`); setNote("Copied to share.");
    } catch { /* the person closed the share sheet */ }
  }

  return <section className={styles.card} aria-labelledby="motd-title">
    <div className={styles.cardHead}><span className={styles.tag}>Molecule of the day</span><span className={styles.muted}>{m.shape}</span></div>
    <h2 id="motd-title" className={styles.motdTitle}>{m.name} <span>{m.formula}</span></h2>
    <p className={styles.fact}>{short}{rest && (more ? ` ${rest}` : "")}</p>
    <div className={styles.row}>
      {rest && <button type="button" className={styles.link} onClick={() => setMore(!more)}>{more ? "Show less" : "Read more"}</button>}
      <span className={styles.grow} />
      <button type="button" className={styles.secondary} onClick={share}><BuilderIcon name="share" />Share</button>
      <Link className={styles.primary} href={`/${locale}/simulations/molecular-geometry-3d/#molecule=${m.slug}`}>See in 3D</Link>
    </div>
    {note && <p className={styles.muted} role="status">{note}</p>}
  </section>;
}

const times = Array.from({ length: 34 }, (_, i) => { const minutes = 6 * 60 + i * 30; return { hour: Math.floor(minutes / 60), minute: minutes % 60 }; });
const label = (h: number, m: number) => new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Daily reminder setting (Android app only). */
export function ReminderCard() {
  const reminder = useReminder();
  const [supported, setSupported] = useState(false), [note, setNote] = useState("");
  useEffect(() => { setSupported(remindersSupported()); }, []);
  // Rebook the next 14 days on every visit, so the reminders never run out.
  useEffect(() => {
    if (!supported) return;
    const book = () => void scheduleReminders(reminder).catch(() => {});
    book();
    const onShow = () => { if (document.visibilityState === "visible") book(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [supported, reminder]);
  if (!supported) return null;
  async function toggle() {
    if (reminder.on) { saveReminder({ ...reminder, on: false }); setNote(""); return; }
    if (await allowReminders().catch(() => false)) { saveReminder({ ...reminder, on: true }); setNote(`You'll get a reminder at ${label(reminder.hour, reminder.minute)}.`); }
    else setNote("Notifications are off for Molecule Kit. Turn them on in Android Settings › Apps › Molecule Kit › Notifications.");
  }
  return <section className={styles.card} aria-labelledby="reminder-title">
    <button type="button" role="switch" aria-checked={reminder.on} className={styles.switch} onClick={toggle}>
      <BuilderIcon name="bell" /><span><b id="reminder-title">Daily reminder</b><small>One notification a day with that day&apos;s build</small></span><i aria-hidden="true" />
    </button>
    {reminder.on && <label className={styles.time}><span>Time</span>
      <select value={`${reminder.hour}:${reminder.minute}`} onChange={(e) => { const [hour, minute] = e.target.value.split(":").map(Number); saveReminder({ ...reminder, hour, minute }); }}>
        {times.map((t) => <option key={`${t.hour}:${t.minute}`} value={`${t.hour}:${t.minute}`}>{label(t.hour, t.minute)}</option>)}
      </select>
    </label>}
    {reminder.on && <button type="button" className={styles.linkBtn} onClick={async () => setNote((await sendTestReminder().catch(() => false)) ? "Test sent. It should appear in about 5 seconds; lock the screen or leave the app to see it." : "Allow notifications for Molecule Kit in Android Settings to get reminders.")}>Send a test reminder</button>}
    {note && <p className={styles.muted} role="status">{note}</p>}
  </section>;
}

/** Shortcuts into the Practice screen, with what is waiting there. */
export function PracticeTiles({ day, locale }: { day: number; locale: string }) {
  const book = useCardBook(), exams = useExamLog();
  const due = decks.reduce((n, d) => n + deckStats(d, book, day).due, 0);
  const tiles = [
    { hash: "flashcards", title: "Flashcards", detail: due ? `${due} due today` : "Symbols, ions, shapes" },
    { hash: "test", title: "Practice test", detail: exams.mistakes.length ? `${exams.mistakes.length} mistakes to review` : "Timed or untimed" },
    { hash: "balance", title: "Balance", detail: "Equations game" },
  ];
  return <section className={styles.tiles} aria-label="Practice">
    {tiles.map((t) => <Link key={t.hash} href={`/${locale}/practice/#${t.hash}`}><BuilderIcon name="practice" /><strong>{t.title}</strong><small>{t.detail}</small></Link>)}
  </section>;
}
