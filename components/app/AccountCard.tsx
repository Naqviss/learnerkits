"use client";

import { useState, useSyncExternalStore } from "react";
import { authEnabled } from "@/lib/auth/client";
import { clearAuthFailure, signInWithGoogle, signOut, useAuth } from "@/lib/auth/session";
import { subscribeSyncStatus, syncStatus } from "@/lib/app/sync";
import styles from "./account.module.css";

const useSyncStatus = () => useSyncExternalStore(subscribeSyncStatus, syncStatus, () => "idle" as const);

const GoogleG = () => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.2 7-10.3 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>;

/** Home card: sign in to keep missions and measurements in your account, or see who is signed in. */
export function AccountCard() {
  const { status, session, failed } = useAuth();
  const sync = useSyncStatus();
  const [busy, setBusy] = useState(false);
  if (!authEnabled || status === "loading") return null;

  if (status === "signedIn") {
    const email = session?.user.email;
    const note = sync === "error" ? "Could not sync. It will retry when you are online." : sync === "syncing" ? "Syncing…" : "Notebook synced to your account.";
    return <section className={styles.card} aria-label="Account">
      <div className={styles.text}><strong>Signed in{email ? ` as ${email}` : ""}</strong><span role="status">{note}</span></div>
      <button type="button" className={styles.secondary} onClick={() => { if (window.confirm("Sign out? Your notebook stays in your account and returns when you sign in again.")) void signOut(); }}>Sign out</button>
    </section>;
  }
  return <section className={styles.card} aria-label="Account">
    <div className={styles.text}>
      <strong>Sync your notebook</strong>
      <span role="status">{failed ? "Sign-in did not finish. Try again." : "Same Google account as the website."}</span>
    </div>
    <button type="button" className={styles.google} disabled={busy} aria-label="Sign in with Google"
      onClick={() => { setBusy(true); clearAuthFailure(); signInWithGoogle().catch(() => undefined).finally(() => setBusy(false)); }}>
      <GoogleG />{busy ? "Opening…" : "Sign in"}
    </button>
  </section>;
}

/** One-line status under the notebook forms. */
export function SyncNote({ fallback }: { fallback?: string }) {
  const { status } = useAuth();
  const sync = useSyncStatus();
  if (fallback) return <>{fallback}</>;
  if (status === "signedIn") return <>{sync === "error" ? "Saved on this device. Will sync when online." : sync === "syncing" ? "Syncing…" : "Synced to your account"}</>;
  return <>{authEnabled ? "Saved on this device. Sign in on Home to sync." : "Saved on this device"}</>;
}
