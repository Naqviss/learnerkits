"use client";

import Link from "next/link";
import { useState } from "react";
import { signInWithGoogle } from "@/lib/auth/session";
import styles from "./workspace.module.css";

const copy: Record<string, { title: string; body: string }> = {
  settings: { title: "Sign in to open your settings", body: "Your details, exam board and email choices belong to your account." },
  progress: { title: "Sign in to see your progress", body: "Your missions, scores and mock exam results are saved to your account." },
  classroom: { title: "Sign in to open your classroom", body: "Join your teacher’s class, open assignments and see your results and feedback." },
  dashboard: { title: "Sign in to open the Teacher Kit", body: "Your classes, lessons, papers and student results are kept in your teacher workspace." },
};

/** Shown in place of a private screen to signed-out visitors (and while the sign-in check runs). */
export function LockScreen({ pathname, checking }: { pathname: string; checking: boolean }) {
  const [busy, setBusy] = useState(false);
  const key = pathname.includes("teacher-kit") ? "dashboard" : pathname.split("/")[2] ?? "classroom";
  const text = copy[key] ?? copy.classroom;
  return <main className={`container ${styles.lock}`}>
    {checking ? <p role="status" className={styles.lockChecking}>Checking your sign-in…</p> : <section aria-labelledby="lock-title">
      <span className={styles.lockIcon} aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
      <h1 id="lock-title">{text.title}</h1>
      <p>{text.body} Sign in with your Google account; it is free and needs no card.</p>
      <div className={styles.lockActions}>
        <button type="button" className="button primary" disabled={busy} aria-busy={busy} onClick={() => { setBusy(true); void signInWithGoogle().finally(() => setBusy(false)); }}>{busy ? "Opening Google…" : "Sign in with Google"}</button>
        <Link className="button" href="/en/simulations">Explore the free labs</Link>
      </div>
      <p className={styles.lockHelp}>New here? <Link href="/en/help#getting-started">See how LearnerKits works</Link>.</p>
    </section>}
  </main>;
}
