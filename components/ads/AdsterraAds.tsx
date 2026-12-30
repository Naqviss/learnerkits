"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePremium } from "@/lib/billing/premium";
import styles from "./AdsterraAds.module.css";

// Adsterra display banners for simulation pages. Every snippet sets the same global `atOptions`,
// so each banner runs in its own iframe. The sandbox omits allow-same-origin so the ad script
// cannot read this site's storage (the sign-in session lives there).
// Nothing is shown to Premium subscribers ("No ads") or in
// embedded labs on school sites. Banners load only in production; development shows placeholders.
// NEXT_PUBLIC_ADSTERRA=off turns them all off.
const units = {
  "728x90": { key: "6b70da4754013ef40d2b9e79ab62281d", width: 728, height: 90 },
  "468x60": { key: "843a9e6a8e11f993cf83fe1b2f3d6eb4", width: 468, height: 60 },
  "320x50": { key: "28d6deb67b7ba55f9616dd13e1078d40", width: 320, height: 50 },
  "300x250": { key: "7c03115755c7568ffaafbe9e6550c47a", width: 300, height: 250 },
  "160x600": { key: "f2fedf242baa75e7c19974ca056cdd0d", width: 160, height: 600 },
  "160x300": { key: "bfadeb9f9620b09db6c6456be39ad534", width: 160, height: 300 },
} as const;
type Size = keyof typeof units;

const enabled = process.env.NEXT_PUBLIC_ADSTERRA !== "off";
const live = process.env.NODE_ENV === "production";

function frame(size: Size) {
  const { key, width, height } = units[size];
  return `<!DOCTYPE html><html><body style="margin:0;overflow:hidden">
<script>atOptions={'key':'${key}','format':'iframe','height':${height},'width':${width},'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/${key}"></script></body></html>`;
}

/** One banner. Its iframe is created when it nears the viewport. */
function Banner({ size }: { size: Size }) {
  const { width, height } = units[size];
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setNear(true); observer.disconnect(); }
    }, { rootMargin: "200px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={styles.slot} style={{ width, height }}>
    {!live ? <span className={styles.placeholder}>Ad {size}</span>
      : near && <iframe title="Advertisement" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcDoc={frame(size)} width={width} height={height} scrolling="no"/>}
  </div>;
}

/** True when the media query matches; false during server rendering. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (change) => { const list = window.matchMedia(query); list.addEventListener("change", change); return () => list.removeEventListener("change", change); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function useAdsAllowed() {
  const premium = usePremium();
  const embedded = useSyncExternalStore(() => () => {}, () => document.documentElement.dataset.simulationEmbed === "true", () => true);
  return enabled && premium === "free" && !embedded;
}

/** 728×90, 468×60 or 320×50, whichever fits. */
export function AdsterraLeaderboard() {
  const allowed = useAdsAllowed();
  const wide = useMedia("(min-width: 780px)");
  const medium = useMedia("(min-width: 520px)");
  if (!allowed) return null;
  const size: Size = wide ? "728x90" : medium ? "468x60" : "320x50";
  return <aside className={styles.block} aria-label="Advertisement"><small>Advertisement</small><Banner key={size} size={size}/></aside>;
}

export function AdsterraRectangle() {
  if (!useAdsAllowed()) return null;
  return <aside className={styles.block} aria-label="Advertisement"><small>Advertisement</small><Banner size="300x250"/></aside>;
}

/** Sticky side banners in the page margins, only on screens wide enough to hold them. */
export function AdsterraRails() {
  const allowed = useAdsAllowed();
  const roomy = useMedia("(min-width: 1580px)");
  if (!allowed || !roomy) return null;
  return <>
    <aside className={`${styles.rail} ${styles.left}`} aria-label="Advertisement"><div><small>Advertisement</small><Banner size="160x600"/></div></aside>
    <aside className={`${styles.rail} ${styles.right}`} aria-label="Advertisement"><div><small>Advertisement</small><Banner size="160x300"/></div></aside>
  </>;
}
