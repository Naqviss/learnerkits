"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n/getMessages";
import { AccountSettings } from "./AccountSettings";
import { CookieSettingsButton } from "@/components/privacy/ConsentManager";
import { applyMotion, applyTheme, defaultSettings, loadSettings, saveSettings, subscribeSettings, type AppSettings, type MotionPreference, type RenderQuality, type ThemePreference } from "@/lib/settings/storage";
import styles from "./settings.module.css";

// Settings, in the order people look for things: who they are (account), what we know about them
// (details), what we send them (emails), how the site looks on this device, then privacy.
export function SettingsClient({ m }: { m: Messages }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const next = loadSettings(); setSettings(next); applyTheme(next.theme); applyMotion(next.motion);
    // The header theme toggle (or another tab) can change settings while this page is open.
    return subscribeSettings(setSettings);
  }, []);

  const commit = (next: AppSettings) => {
    setSettings(next); saveSettings(next); setSaved(true); window.setTimeout(() => setSaved(false), 1400);
  };

  return <main className={`container ${styles.page}`}>
    <header className={styles.hero}>
      <span className="eyebrow">{m.navigation.settings}</span>
      <h1>{m.settings.title}</h1>
      <p>Your account, your details, the emails you get, and how LearnerKits looks on this device.</p>
    </header>
    <div className={styles.layout}>
      <nav className={styles.toc} aria-label="Settings sections">
        <a href="#account">Account</a>
        <a href="#details">Your details</a>
        <a href="#emails">Emails</a>
        <a href="#appearance">Appearance</a>
        <a href="#privacy">Privacy and data</a>
      </nav>
      <div className={styles.sections}>
        <AccountSettings />

        <section className={styles.card} id="appearance" aria-labelledby="appearance-title">
          <h2 id="appearance-title">Appearance and performance</h2>
          <p className={styles.muted}>These apply to this device only.</p>
          <div className={styles.rows}>
            <label className={styles.row}><span><strong>{m.settings.theme}</strong><span className={styles.muted}>{m.settings.themeHelp}</span></span>
              <select value={settings.theme} onChange={(e) => commit({ ...settings, theme: e.target.value as ThemePreference })}><option value="light">{m.settings.light}</option><option value="dark">{m.settings.dark}</option><option value="system">{m.settings.system}</option></select></label>
            <label className={styles.row}><span><strong>{m.settings.quality}</strong><span className={styles.muted}>{m.settings.qualityHelp}</span></span>
              <select value={settings.quality} onChange={(e) => commit({ ...settings, quality: e.target.value as RenderQuality })}><option value="low">{m.settings.low}</option><option value="medium">{m.settings.medium}</option><option value="high">{m.settings.high}</option></select></label>
            <label className={styles.row}><span><strong>{m.settings.motion}</strong><span className={styles.muted}>{m.settings.motionHelp}</span></span>
              <select value={settings.motion} onChange={(e) => commit({ ...settings, motion: e.target.value as MotionPreference })}><option value="system">{m.settings.system}</option><option value="reduce">{m.settings.reduce}</option><option value="full">{m.settings.full}</option></select></label>
          </div>
          <p className={styles.muted} role="status">{saved ? m.settings.saved : m.settings.applies}</p>
        </section>

        <section className={styles.card} id="privacy" aria-labelledby="privacy-title">
          <h2 id="privacy-title">Privacy and data</h2>
          <p className={styles.muted}>To open your workspace faster, LearnerKits keeps a copy of your dashboard, plan and details in this browser. Signing out removes all of it from the device. Lab missions and topic test scores are also kept in this browser.</p>
          <div className={styles.links}><CookieSettingsButton /><Link className="button" href="/en/privacy">Privacy policy</Link><Link className="button" href="/en/help">Help centre</Link></div>
        </section>
      </div>
    </div>
  </main>;
}
