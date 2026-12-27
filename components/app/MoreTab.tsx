"use client";

import { loadSettings, saveSettings, type ThemePreference } from "@/lib/settings/storage";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RemoveAdsSheet } from "@/components/app/RemoveAds";
import { adsSupported } from "@/lib/ads/admob";
import { AppIcon } from "@/components/app/AppIcon";
import { AppSheet } from "@/components/app/AppSheet";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { appName, appVersion, contactEmail, developerName } from "@/lib/app/info";
import styles from "./about.module.css";

/** The fifth bottom tab: a small sheet with Help and About. About opens in its own sheet. */
export function MoreTab({ locale, current }: { locale: string; current: boolean }) {
  const [sheet, setSheet] = useState<"more" | "about" | "ads" | null>(null);
  const [android, setAndroid] = useState(false); // subscriptions exist only in the Play Store app
  useEffect(() => setAndroid(adsSupported()), []);
  const close = () => setSheet(null);
  return <>
    <button type="button" className="kitNavTab" aria-current={current ? "page" : undefined} aria-haspopup="dialog" onClick={() => setSheet("more")}>
      <span className="kitNavIcon" aria-hidden="true"><AppIcon name="more" /></span>
      <span>More</span>
    </button>
    <AppSheet open={sheet === "more"} title="More" onClose={close}>
      <div className={styles.about}>
        <nav className={styles.links} aria-label="More">
          <Link href={`/${locale}/help`} onClick={close}><span><AppIcon name="help" />Help and how-to</span><BuilderIcon name="back" /></Link>
          <button type="button" onClick={() => setSheet("about")}><span><AppIcon name="info" />About {appName}</span><BuilderIcon name="back" /></button>
          {android && <button type="button" onClick={() => setSheet("ads")}><span><AppIcon name="noads" />Remove ads</span><BuilderIcon name="back" /></button>}
        </nav>
      </div>
    </AppSheet>
    <RemoveAdsSheet open={sheet === "ads"} onClose={close} />
    <AboutSheet locale={locale} open={sheet === "about"} onClose={close} />
  </>;
}

/** Version, theme, privacy, licences, contact and sources. */
function AboutSheet({ locale, open, onClose }: { locale: string; open: boolean; onClose: () => void }) {
  return (
    <AppSheet open={open} title={`About ${appName}`} onClose={onClose}>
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
          <Link href={`/${locale}/privacy`} onClick={onClose}>Privacy policy<BuilderIcon name="back" /></Link>
          <Link href={`/${locale}/licenses`} onClick={onClose}>Open-source licences<BuilderIcon name="back" /></Link>
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`${appName} ${appVersion}`)}`}>Contact us<small>{contactEmail}</small></a>
        </nav>
        <section className={styles.sources}>
          <h3>Data sources</h3>
          <p>Molecule bond lengths are measured values from the NIST Computational Chemistry Comparison and Benchmark Database, the Crystallography Open Database, published papers and Wikipedia. Element names follow IUPAC. Simulations are simplified teaching models, not tools for engineering or safety decisions.</p>
        </section>
        <p className={styles.copyright}>© {new Date().getFullYear()} {developerName}</p>
      </div>
    </AppSheet>
  );
}
