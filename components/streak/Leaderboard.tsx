"use client";

import { useEffect, useState } from "react";
import { AccountCard } from "@/components/app/AccountCard";
import { authEnabled } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/session";
import { fetchLeaderboard, reportLesson, type Row } from "@/lib/streak/leaderboard";
import type { SubjectSlug } from "@/lib/subjects/catalog";
import styles from "./streak.module.css";

export function Leaderboard({ subject, done }: { subject: SubjectSlug; done: boolean }) {
  const { status } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (status !== "signedIn") return;
    let live = true;
    setRows(null); setFailed(false);
    // Resend today's lesson first (it counts once), in case it was finished offline or before sign-in.
    (done ? reportLesson(subject, 0).catch(() => undefined) : Promise.resolve())
      .then(() => fetchLeaderboard(subject))
      .then((list) => { if (live) setRows(list); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [status, subject, done]);

  return <section className={styles.card} aria-labelledby="board-title">
    <h2 id="board-title">Leaderboard</h2>
    {!authEnabled ? <p className={styles.muted}>The leaderboard is not available in this version yet.</p>
      : status !== "signedIn" ? <><p className={styles.muted}>Sign in to join. Others only see a made-up nickname.</p><AccountCard /></>
      : failed ? <p className={styles.muted}>Could not load the leaderboard. Check your connection.</p>
      : !rows ? <p className={styles.muted}>Loading…</p>
      : !rows.length ? <p className={styles.muted}>Nobody is on the board yet. Finish a lesson to be first.</p>
      : <ol className={styles.board}>{rows.map((r) => <li key={r.nickname} className={r.is_me ? styles.me : undefined}>
          <b>{r.place}</b><span>{r.nickname}{r.is_me ? " (you)" : ""}</span><em>{r.streak} days · {r.xp} XP</em>
        </li>)}</ol>}
  </section>;
}
