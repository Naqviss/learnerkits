"use client";

import { loadSettings, saveSettings, type ThemePreference } from "@/lib/settings/storage";
import Link from "next/link";
import { useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { appName, appVersion, contactEmail, developerName } from "@/lib/app/info";
import styles from "./about.module.css";

/** Help link for the Home header, styled like the About button beside it. */
export function HelpButton({ locale }: { locale: string }) {
  return <Link className={styles.trigger} href={`/${locale}/help`} aria-label="Help">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" /></svg>
  </Link>;
}

/** Info button for the Home header: opens the About sheet (version, privacy, licences, contact, sources). */
export function AboutButton({ locale }: { locale: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={styles.trigger} aria-label={`About ${appName}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <BuilderIcon name="info" />
    </button>
    <AppSheet open={open} title={`About ${appName}`} onClose={() => setOpen(false)}>
      <div className={styles.about}>
        <div className={styles.identity}>
          <img src="/favicon.svg" width="56" height="56" alt="" />
          <div><strong>{appName}</strong><span>Version {appVersion} · by {developerName}</span></div>
        </div>
        <p>Interactive simulations for space, physics, geography, environmental science, chemistry and mathematics. Everything is bundled with the app, so it works offline. Signing in is optional and only syncs your missions and measurements.</p>
        <label>Theme <select defaultValue={loadSettings().theme} onChange={event => saveSettings({ ...loadSettings(), theme: event.target.value as ThemePreference })}>
          <option value="light">Light</option><option value="dark">Dark</option><option value="system">Use device setting</option>
        </select></label>
        <nav className={styles.links} aria-label="About">
          <Link href={`/${locale}/help`} onClick={() => setOpen(false)}>Help and how-to<BuilderIcon name="back" /></Link>
          <Link href={`/${locale}/privacy`} onClick={() => setOpen(false)}>Privacy policy<BuilderIcon name="back" /></Link>
          <Link href={`/${locale}/licenses`} onClick={() => setOpen(false)}>Open-source licences<BuilderIcon name="back" /></Link>
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`${appName} ${appVersion}`)}`}>Contact us<small>{contactEmail}</small></a>
        </nav>
        <section className={styles.sources}>
          <h3>Data sources</h3>
          <p>Molecule bond lengths are measured values from the NIST Computational Chemistry Comparison and Benchmark Database, the Crystallography Open Database, published papers and Wikipedia. Element names follow IUPAC. Simulations are simplified teaching models, not tools for engineering or safety decisions.</p>
        </section>
        <p className={styles.copyright}>© {new Date().getFullYear()} {developerName}</p>
      </div>
    </AppSheet>
  </>;
}
