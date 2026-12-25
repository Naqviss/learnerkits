"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ADS_REMOVED_EVENT, adsRemoved, checkPurchase } from "@/lib/app/purchases";
import { adsSupported, BANNER_HEIGHT, hideBanner, screenShowsAds, showBanner } from "@/lib/app/ads";

/** Shows the AdMob banner just above the tab bar on the Home, Practice and Elements screens. Renders nothing itself. */
export function AdBanner() {
  const pathname = usePathname() ?? "";
  const [removed, setRemoved] = useState(true); // assume removed until the saved answer is read, so no ad flashes
  useEffect(() => {
    const sync = () => setRemoved(adsRemoved());
    sync(); void checkPurchase();
    window.addEventListener(ADS_REMOVED_EVENT, sync);
    return () => window.removeEventListener(ADS_REMOVED_EVENT, sync);
  }, []);
  const wanted = screenShowsAds(pathname) && !removed;
  useEffect(() => {
    if (!adsSupported()) return;
    const root = document.documentElement;
    if (!wanted) { root.style.removeProperty("--ad-h"); void hideBanner(); return; }
    const nav = document.querySelector<HTMLElement>(".kitNav");
    const above = Math.round(nav?.getBoundingClientRect().height ?? 64);
    root.style.setProperty("--ad-h", `${BANNER_HEIGHT}px`); // leaves room so the banner never covers content
    void showBanner(above).catch(() => root.style.removeProperty("--ad-h"));
    return () => { root.style.removeProperty("--ad-h"); void hideBanner(); };
  }, [wanted]);
  return null;
}
