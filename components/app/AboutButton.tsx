"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adsSupported } from "@/lib/app/ads";
import { ADS_REMOVED_EVENT, adsRemoved, buyRemoveAds, removeAdsPrice, restorePurchase } from "@/lib/app/purchases";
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
function RemoveAds() {
  const [show, setShow] = useState(false), [removed, setRemoved] = useState(false), [price, setPrice] = useState<string | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!adsSupported()) return;
    setShow(true);
    const sync = () => setRemoved(adsRemoved());
    sync();
    window.addEventListener(ADS_REMOVED_EVENT, sync);
    void removeAdsPrice().then(setPrice).catch(() => {});
    return () => window.removeEventListener(ADS_REMOVED_EVENT, sync);
  }, []);
  if (!show) return null;
  if (removed) return <p className={styles.removeNote} role="status"><strong>Ads removed.</strong> Thank you for supporting Molecule Kit!</p>;
  async function run(task: () => Promise<string>) { setBusy(true); setNote(await task().catch((e) => e?.message ?? "Something went wrong.")); setBusy(false); }
  return <div className={styles.remove}>
    <button type="button" disabled={busy} onClick={() => run(async () => { const r = await buyRemoveAds(); return r === "bought" ? "Thank you! Ads are removed." : r === "cancelled" ? "" : r; })}>
      {busy ? "Please wait…" : `Remove ads${price ? ` · ${price}` : ""} (one-time)`}
    </button>
    <button type="button" disabled={busy} onClick={() => run(async () => (await restorePurchase()) ? "Purchase restored. Ads are removed." : "No earlier purchase found for this Google account.")}>Restore purchase</button>
    {note && <p role="status">{note}</p>}
  </div>;
}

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
        <p>Build molecules, explore their 3D shapes and look up every element. Everything is bundled with the app, so it works offline. The app shows ads; we collect nothing about you, and ads are set to child-directed, non-personalised mode.</p>
        <RemoveAds />
        <nav className={styles.links} aria-label="About">
          <Link href={`/${locale}/help`} onClick={() => setOpen(false)}>Help and how-to<BuilderIcon name="back" /></Link>
          <Link href={`/${locale}/privacy`} onClick={() => setOpen(false)}>Privacy policy<BuilderIcon name="back" /></Link>
          <Link href={`/${locale}/licenses`} onClick={() => setOpen(false)}>Open-source licences<BuilderIcon name="back" /></Link>
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`${appName} ${appVersion}`)}`}>Contact us<small>{contactEmail}</small></a>
        </nav>
        <section className={styles.sources}>
          <h3>Data sources</h3>
          <p>Bond lengths are measured values from the NIST Computational Chemistry Comparison and Benchmark Database, the Crystallography Open Database, published papers and Wikipedia. Element names follow IUPAC.</p>
        </section>
        <p className={styles.copyright}>© {new Date().getFullYear()} {developerName}</p>
      </div>
    </AppSheet>
  </>;
}
