"use client";

import Link from "next/link";
import { useState } from "react";
import { signInWithGoogle, signOut, useAuth } from "@/lib/auth/session";
import { saveProfile, useProfile } from "@/lib/profile/client";
import { roles } from "@/lib/profile/fields";
import { useAccountPlan } from "@/lib/profile/plan";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import styles from "./settings.module.css";

/** Account, registration details and email sections of the Settings page. */
export function AccountSettings() {
  const { status, session } = useAuth();
  const user = status === "signedIn" ? session?.user : undefined;
  const profile = useProfile(user?.id);
  const plan = useAccountPlan(user?.id, profile.profile && (profile.profile.role === "teacher" || profile.profile.role === "institute") ? "teacher" : "student");
  const [busy, setBusy] = useState(false);
  const [emailNote, setEmailNote] = useState("");

  if (status === "loading") return <section className={styles.card} id="account"><p className={styles.muted} role="status">Loading your account…</p></section>;
  if (!user) return <section className={styles.card} id="account" aria-labelledby="account-title">
    <h2 id="account-title">Account</h2>
    <p className={styles.muted}>Sign in with Google to manage your details, exam board and email preferences. Appearance settings below work without an account.</p>
    <div><button type="button" className="button primary" onClick={() => void signInWithGoogle()}>Sign in with Google</button></div>
  </section>;

  const metadata = user.user_metadata ?? {};
  const name = profile.profile?.fullName || [metadata.full_name, metadata.name].find((value): value is string => typeof value === "string" && Boolean(value.trim())) || user.email || "";
  const avatar = [metadata.avatar_url, metadata.picture].find((value): value is string => typeof value === "string" && value.startsWith("https://"));
  const roleLabel = profile.profile ? roles.find((item) => item.id === profile.profile!.role)?.label : undefined;

  async function setNewsletter(next: boolean) {
    if (!user || !profile.profile) return;
    setEmailNote("Saving…");
    const problem = await saveProfile(user.id, { ...profile.profile, newsletter: next });
    setEmailNote(problem ? problem : next ? "You will get the newsletter." : "You will not get the newsletter.");
  }

  return <>
    <section className={styles.card} id="account" aria-labelledby="account-title" data-clarity-mask="true">
      <h2 id="account-title">Account</h2>
      <div className={styles.account}>
        <span className={styles.avatar} aria-hidden="true">{avatar ? <img src={avatar} alt="" width={56} height={56} referrerPolicy="no-referrer" /> : name.charAt(0).toUpperCase()}</span>
        <div>
          <strong>{name}</strong>
          {user.email && <span>{user.email}</span>}
          <span className={styles.tags}>{roleLabel && <b>{roleLabel}</b>}{plan && <b data-premium={plan.premium}>{plan.label}</b>}{plan?.detail && <small>{plan.detail}</small>}</span>
        </div>
        <button type="button" className="button" disabled={busy} aria-busy={busy} onClick={async () => { setBusy(true); try { await signOut(); } finally { setBusy(false); } }}>Sign out</button>
      </div>
      <p className={styles.muted}>You sign in with Google, so your name, email and picture come from your Google account.</p>
    </section>

    <section className={styles.card} id="details" aria-labelledby="details-title">
      <h2 id="details-title">Your details</h2>
      <p className={styles.muted}>Your role decides which workspace you see, and your exam board decides what Exam Prep opens on.</p>
      {profile.status === "ready" && profile.profile
        ? <OnboardingDialog key={user.id} user={user} initial={profile.profile} onSaved={() => {}} inline />
        : profile.status === "error"
          ? <p className={styles.notice} role="alert">Your details could not be loaded. Check your connection and reload the page.</p>
          : <p className={styles.muted} role="status">Loading your details…</p>}
    </section>

    {profile.profile && <section className={styles.card} id="emails" aria-labelledby="emails-title">
      <h2 id="emails-title">Emails</h2>
      <label className={styles.toggle}>
        <input type="checkbox" checked={profile.profile.newsletter} onChange={(event) => void setNewsletter(event.target.checked)} />
        <span><strong>LearnerKits newsletter</strong><small>New labs, exam tips and study ideas, now and then. You can turn it off here at any time.</small></span>
      </label>
      {emailNote && <p className={styles.muted} role="status">{emailNote}</p>}
    </section>}

    <p className={styles.help}>Need help with your account? <Link href="/en/help#account">Read the account guide</Link>.</p>
  </>;
}
