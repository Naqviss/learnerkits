"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { adsRemoved } from "@/lib/app/purchases";
import { adsSupported, FIRST_INTERSTITIAL_MS, prepareInterstitial, REPEAT_INTERSTITIAL_MS, screenShowsAds, showInterstitial } from "@/lib/app/ads";

/**
 * Shows a full-screen ad one minute after the app opens, then at most every five minutes.
 * It only appears on a calm screen (Home, Practice, Elements), never while someone is building or rotating a 3D model.
 */
export function InterstitialAd() {
  const pathname = usePathname() ?? "";
  const calm = useRef(false);
  calm.current = screenShowsAds(pathname);
  useEffect(() => {
    if (!adsSupported()) return;
    let nextAt = Date.now() + FIRST_INTERSTITIAL_MS, ready = false, preparing = false, alive = true;
    const tick = window.setInterval(async () => {
      if (!alive || document.visibilityState !== "visible" || adsRemoved()) return;
      const now = Date.now();
      if (!ready && !preparing && now >= nextAt - 20_000) {
        preparing = true;
        ready = await prepareInterstitial().catch(() => false);
        preparing = false;
        if (!ready) nextAt = now + 60_000; // no ad available: try again in a minute
      }
      if (ready && now >= nextAt && calm.current) {
        ready = false;
        nextAt = now + REPEAT_INTERSTITIAL_MS;
        await showInterstitial().catch(() => {});
      }
    }, 5000);
    return () => { alive = false; window.clearInterval(tick); };
  }, []);
  return null;
}
